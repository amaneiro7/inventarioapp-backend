'use strict'

const fs = require('node:fs')
const path = require('node:path')
const dotenv = require('dotenv')
const { Client } = require('pg')
const { DEFAULT_CODE_ALIASES, parseBncAgenciesFromHtml, matchDbLocationsWithBnc } = require('./bnc-agency-matcher')

const DEFAULT_BNC_URL = 'https://www.bncenlinea.com/agencias/?id=5'

function loadEnv() {
	const envMap = {
		production: '.env.prod',
		development: '.env.development',
		e2e: '.env.e2e'
	}
	const nodeEnv = process.env.NODE_ENV || 'development'
	if (envMap[nodeEnv] && fs.existsSync(envMap[nodeEnv])) {
		dotenv.config({ path: envMap[nodeEnv], quiet: true })
	}
	if (fs.existsSync('.env')) {
		dotenv.config({ path: '.env', quiet: true })
	}
}

function parseArgValue(args, flag) {
	const eq = args.find(a => a.startsWith(`${flag}=`))
	if (eq) return eq.slice(flag.length + 1)
	const idx = args.indexOf(flag)
	if (idx !== -1 && idx + 1 < args.length) return args[idx + 1]
	return null
}

function parseAliases(raw) {
	const aliases = {}
	if (!raw) return aliases
	for (const pair of raw.split(',')) {
		const [from, to] = pair.split('=').map(s => (s || '').trim().replace(/^0+/, ''))
		if (from && to) aliases[from] = to
	}
	return aliases
}

function parseCodeSet(raw) {
	if (!raw) return null
	const set = new Set(
		raw
			.split(',')
			.map(s => s.trim().toUpperCase().replace(/^0+/, ''))
			.filter(Boolean)
	)
	return set.size > 0 ? set : null
}

async function loadBncAgencies({ filePath, url }) {
	if (filePath) {
		const content = fs.readFileSync(path.resolve(filePath), 'utf8')
		return parseBncAgenciesFromHtml(content)
	}
	const response = await fetch(url, {
		headers: { 'User-Agent': 'Mozilla/5.0 (compatible; InventarioSync/1.0)' },
		signal: AbortSignal.timeout(20000)
	})
	if (!response.ok) {
		throw new Error(`Error al consultar ${url}: HTTP ${response.status}`)
	}
	const html = await response.text()
	return parseBncAgenciesFromHtml(html)
}

async function main() {
	loadEnv()
	const args = process.argv.slice(2).filter(arg => arg !== '--')
	const apply = args.includes('--apply')
	const coordsOnly = args.includes('--coords-only')
	const filePath = parseArgValue(args, '--file')
	const url = parseArgValue(args, '--url') || DEFAULT_BNC_URL
	const extraAliases = parseAliases(parseArgValue(args, '--code-alias'))
	const onlyCodes = parseCodeSet(parseArgValue(args, '--only-codes'))
	const codeAliases = { ...DEFAULT_CODE_ALIASES, ...extraAliases }

	console.log(`Modo: ${apply ? 'APPLY (escribirá en BD)' : 'DRY-RUN (solo lectura)'}`)
	console.log(`Fuente: ${filePath ? path.resolve(filePath) : url}`)
	console.log(`Alias activos: ${JSON.stringify(codeAliases)}`)
	console.log(`Actualizar address: ${coordsOnly ? 'NO (--coords-only)' : 'SÍ'}`)

	const bncAgencies = await loadBncAgencies({ filePath, url })
	console.log(`Agencias válidas extraídas de BNC: ${bncAgencies.length}`)

	const client = new Client({
		user: process.env.POSTGRES_USER || 'postgres',
		password: process.env.POSTGRES_PASSWORD,
		host: process.env.POSTGRES_HOST || 'localhost',
		port: Number(process.env.POSTGRES_PORT || 5432),
		database: process.env.POSTGRES_DB || 'inventoryApp',
		ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: true } : false
	})

	await client.connect()
	try {
		const { rows } = await client.query(`
			SELECT
				l.id AS "locationId",
				l.name AS "locationName",
				l.type_of_site_id AS "typeOfSiteId",
				l.location_status_id AS "locationStatusId",
				s.id AS "siteId",
				s.name AS "siteName",
				s.address AS "address",
				s.latitude AS "latitude",
				s.longitude AS "longitude"
			FROM locations l
			INNER JOIN sites s ON s.id = l.site_id
			ORDER BY l.name ASC
		`)

		const result = matchDbLocationsWithBnc({
			dbLocations: rows,
			bncAgencies,
			codeAliases
		})

		const filteredSiteUpdates = onlyCodes
			? result.siteUpdates.filter(su => {
					const matchedCodes = result.matched
						.filter(m => m.db.siteId === su.siteId)
						.flatMap(m => [m.extractedCode.toUpperCase().replace(/^0+/, ''), m.baseCode])
					return matchedCodes.some(c => onlyCodes.has(c))
				})
			: result.siteUpdates

		const conflictSiteIds = new Set(result.siteConflicts.map(c => c.siteId))
		const safeSiteUpdates = filteredSiteUpdates.filter(su => !conflictSiteIds.has(su.siteId))

		const matchBreakdown = result.matched.reduce((acc, m) => {
			acc[m.matchType] = (acc[m.matchType] || 0) + 1
			return acc
		}, {})

		const summary = {
			generatedAt: new Date().toISOString(),
			mode: apply ? 'apply' : 'dry-run',
			bncAgenciesCount: bncAgencies.length,
			dbLocationsTotal: rows.length,
			skippedNonAgencyCount: result.skippedNonAgency.length,
			matchedLocationsCount: result.matched.length,
			matchBreakdown,
			siteUpdatesCount: safeSiteUpdates.length,
			siteConflictsCount: result.siteConflicts.length,
			needsReviewCount: result.needsReview.length,
			missingOperativeCount: result.missingOperative.length,
			missingAlreadyClosedCount: result.missingAlreadyClosed.length
		}

		console.log('\n=== RESUMEN ===')
		console.log(JSON.stringify(summary, null, 2))

		if (result.needsReview.length > 0) {
			console.log('\n=== REQUIEREN REVISIÓN MANUAL (AMBIGUOS) ===')
			for (const item of result.needsReview) {
				console.log(`- ${item.db.locationName} (code=${item.extractedCode}) ->`, item.candidates)
			}
		}

		if (result.siteConflicts.length > 0) {
			console.log('\n=== CONFLICTOS DE SITIO COMPARTIDO (NO SE ACTUALIZAN AUTOMÁTICAMENTE) ===')
			console.log(JSON.stringify(result.siteConflicts, null, 2))
		}

		if (result.missingOperative.length > 0) {
			console.log('\n=== AGENCIAS OPERATIVAS AUSENTES EN BNC WEB ===')
			for (const item of result.missingOperative) {
				console.log(`- ${item.locationName} (site: ${item.siteName})`)
			}
			console.log('\nTip: usa "pnpm run locations:close-missing" para seleccionar cuáles marcar como cerradas.')
		}

		fs.mkdirSync(path.resolve('logs'), { recursive: true })
		const reportPath = path.resolve('logs/bnc-agencies-sync-report.json')
		fs.writeFileSync(
			reportPath,
			JSON.stringify(
				{
					summary,
					siteUpdates: safeSiteUpdates,
					siteConflicts: result.siteConflicts,
					needsReview: result.needsReview,
					missingOperative: result.missingOperative
				},
				null,
				2
			),
			'utf8'
		)
		console.log(`\nReporte detallado guardado en: ${reportPath}`)

		if (apply && safeSiteUpdates.length > 0) {
			await client.query('BEGIN')
			try {
				let updatedCount = 0
				for (const su of safeSiteUpdates) {
					if (coordsOnly || !su.newAddress) {
						await client.query(`UPDATE sites SET latitude = $1, longitude = $2 WHERE id = $3`, [
							su.newLatitude,
							su.newLongitude,
							su.siteId
						])
					} else {
						await client.query(
							`UPDATE sites SET latitude = $1, longitude = $2, address = $3 WHERE id = $4`,
							[su.newLatitude, su.newLongitude, su.newAddress, su.siteId]
						)
					}
					updatedCount += 1
				}
				await client.query('COMMIT')
				console.log(`\nOK: Se actualizaron ${updatedCount} sitios en PostgreSQL.`)
				console.log('Recuerda limpiar la caché de "sites:*" y "locations:*" desde Admin -> Limpiar Caché.')
			} catch (err) {
				await client.query('ROLLBACK')
				throw err
			}
		}
	} finally {
		await client.end()
	}
}

main().catch(err => {
	console.error('Error ejecutando sync-bnc-agencies:', err)
	process.exit(1)
})
