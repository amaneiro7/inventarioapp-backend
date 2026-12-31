'use strict'

const fs = require('node:fs')
const path = require('node:path')
const readline = require('node:readline/promises')
const { stdin, stdout } = require('node:process')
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

function parseSelectionIndices(raw, max) {
	const normalized = String(raw || '')
		.trim()
		.toLowerCase()
	if (!normalized || normalized === 'none' || normalized === '0') return []
	if (normalized === 'all' || normalized === 'todos' || normalized === '*') {
		return Array.from({ length: max }, (_, idx) => idx)
	}
	const set = new Set()
	for (const part of normalized.split(',')) {
		const trimmed = part.trim()
		const rangeMatch = trimmed.match(/^(\d+)\s*-\s*(\d+)$/)
		if (rangeMatch) {
			const start = Number.parseInt(rangeMatch[1], 10)
			const end = Number.parseInt(rangeMatch[2], 10)
			for (let i = Math.min(start, end); i <= Math.max(start, end); i += 1) {
				if (i >= 1 && i <= max) set.add(i - 1)
			}
			continue
		}
		const n = Number.parseInt(trimmed, 10)
		if (Number.isInteger(n) && n >= 1 && n <= max) {
			set.add(n - 1)
		}
	}
	return [...set].sort((a, b) => a - b)
}

async function loadBncAgencies({ filePath, url }) {
	if (filePath) {
		return parseBncAgenciesFromHtml(fs.readFileSync(path.resolve(filePath), 'utf8'))
	}
	const response = await fetch(url, {
		headers: { 'User-Agent': 'Mozilla/5.0 (compatible; InventarioSync/1.0)' },
		signal: AbortSignal.timeout(20000)
	})
	if (!response.ok) {
		throw new Error(`Error al consultar ${url}: HTTP ${response.status}`)
	}
	return parseBncAgenciesFromHtml(await response.text())
}

async function main() {
	loadEnv()
	const args = process.argv.slice(2).filter(arg => arg !== '--')
	const dryRun = args.includes('--dry-run')
	const autoYes = args.includes('--yes')
	const filePath = parseArgValue(args, '--file')
	const url = parseArgValue(args, '--url') || DEFAULT_BNC_URL
	const codesArg = parseArgValue(args, '--codes')
	const statusArg = parseArgValue(args, '--status')
	const extraAliases = parseAliases(parseArgValue(args, '--code-alias'))
	const codeAliases = { ...DEFAULT_CODE_ALIASES, ...extraAliases }

	const bncAgencies = await loadBncAgencies({ filePath, url })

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
		const [{ rows: statusRows }, { rows: locationRows }] = await Promise.all([
			client.query('SELECT id, name FROM location_status ORDER BY id ASC'),
			client.query(`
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
		])

		const validStatusMap = new Map(statusRows.map(s => [String(s.id), s.name]))
		const { missingOperative } = matchDbLocationsWithBnc({
			dbLocations: locationRows,
			bncAgencies,
			codeAliases
		})

		if (missingOperative.length === 0) {
			console.log('No hay agencias operativas ausentes en bncenlinea.com.')
			return
		}

		console.log('\n=== AGENCIAS OPERATIVAS AUSENTES EN BNC WEB ===')
		missingOperative.forEach((item, idx) => {
			console.log(`  [${idx + 1}] ${item.locationName} (site: ${item.siteName})`)
		})

		if (dryRun) {
			console.log('\nModo --dry-run: no se realizaron cambios en BD.')
			return
		}

		let selected = []
		let targetStatus = statusArg ? String(statusArg).trim() : null

		if (codesArg) {
			const wanted = new Set(
				codesArg
					.split(',')
					.map(s => s.trim().toUpperCase().replace(/^0+/, ''))
					.filter(Boolean)
			)
			selected = missingOperative.filter(item => {
				const raw = String(item.extractedCode || '')
					.toUpperCase()
					.replace(/^0+/, '')
				const base = String(item.baseCode || '')
				return wanted.has(raw) || wanted.has(base)
			})
			targetStatus = targetStatus || '3'
		} else {
			const rl = readline.createInterface({ input: stdin, output: stdout })
			try {
				const answer = await rl.question(
					'\nSelecciona los números a modificar (ej: 1,3,5 | 1-4 | all | none): '
				)
				const indices = parseSelectionIndices(answer, missingOperative.length)
				selected = indices.map(i => missingOperative[i])

				if (selected.length === 0) {
					console.log('No se seleccionó ninguna agencia. Operación cancelada.')
					return
				}

				if (!targetStatus) {
					console.log('\nEstados disponibles:')
					for (const s of statusRows) {
						if (String(s.id) === '1') continue
						console.log(`  ${s.id} - ${s.name}`)
					}
					const stAnswer = await rl.question('Código del nuevo estado [default: 3]: ')
					targetStatus = stAnswer.trim() || '3'
				}

				if (!validStatusMap.has(targetStatus) || targetStatus === '1') {
					console.log(`Estado inválido: '${targetStatus}'. Operación cancelada.`)
					return
				}

				console.log(
					`\nSe actualizarán ${selected.length} agencia(s) al estado '${targetStatus}' (${validStatusMap.get(targetStatus)}):`
				)
				for (const item of selected) {
					console.log(`  - ${item.locationName}`)
				}

				const confirm = await rl.question('\n¿Confirmar actualización en BD? (s/N): ')
				if (!['s', 'si', 'sí', 'y', 'yes'].includes(confirm.trim().toLowerCase())) {
					console.log('Operación cancelada por el usuario.')
					return
				}
			} finally {
				rl.close()
			}
		}

		if (selected.length === 0) {
			console.log('Ninguna agencia coincidió con los códigos indicados.')
			return
		}
		if (!validStatusMap.has(targetStatus) || targetStatus === '1') {
			throw new Error(`Estado destino inválido: '${targetStatus}'.`)
		}
		if (codesArg && !autoYes) {
			const rl = readline.createInterface({ input: stdin, output: stdout })
			try {
				const confirm = await rl.question(
					`\nSe actualizarán ${selected.length} agencia(s) al estado '${targetStatus}' (${validStatusMap.get(targetStatus)}). ¿Confirmar? (s/N): `
				)
				if (!['s', 'si', 'sí', 'y', 'yes'].includes(confirm.trim().toLowerCase())) {
					console.log('Operación cancelada por el usuario.')
					return
				}
			} finally {
				rl.close()
			}
		}

		await client.query('BEGIN')
		try {
			const ids = selected.map(s => s.locationId)
			const updateRes = await client.query(
				'UPDATE locations SET location_status_id = $1, updated_at = NOW() WHERE id = ANY($2::uuid[])',
				[targetStatus, ids]
			)
			await client.query('COMMIT')
			console.log(
				`\nOK: ${updateRes.rowCount} agencia(s) actualizadas a '${targetStatus}' (${validStatusMap.get(targetStatus)}).`
			)
			console.log('Recuerda limpiar la caché de "locations:*" desde Admin -> Limpiar Caché.')
		} catch (err) {
			await client.query('ROLLBACK')
			throw err
		}
	} finally {
		await client.end()
	}
}

main().catch(err => {
	console.error('Error ejecutando close-missing-agencies:', err)
	process.exit(1)
})
