'use strict'

const DEFAULT_CODE_ALIASES = Object.freeze({
	542: '222'
})

const FILLER_TOKENS = new Set([
	'agencia',
	'taquilla',
	'banco',
	'bnc',
	'de',
	'del',
	'la',
	'las',
	'el',
	'los',
	'en',
	'y',
	'cc',
	'centro',
	'comercial',
	'av',
	'avenida',
	'edif',
	'edificio',
	'sede',
	'interna'
])

function decodeHtmlEntities(input) {
	return String(input || '')
		.replace(/&quot;/g, '"')
		.replace(/&amp;/g, '&')
		.replace(/&lt;/g, '<')
		.replace(/&gt;/g, '>')
		.replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
}

function normalizeText(value) {
	return String(value || '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
}

function tokenizeSignificant(value) {
	return normalizeText(value)
		.split(/\s+/)
		.filter(token => token.length > 1 && !FILLER_TOKENS.has(token))
}

/**
 * Extracts agency numeric code and optional letter suffix from names like:
 * "Agencia (067) Cagua Súper Líder" -> { rawCode: '067', baseCode: '67', suffix: '' }
 * "Agencia (125C) Hospital Universitario" -> { rawCode: '125C', baseCode: '125', suffix: 'C' }
 */
function extractAgencyCode(locationName) {
	const match = String(locationName || '').match(/\(0*(\d+)([A-Za-z]*)\)/)
	if (!match) return null
	const baseCode = String(Number.parseInt(match[1], 10))
	const suffix = (match[2] || '').toUpperCase()
	const rawInner =
		String(locationName)
			.match(/\(([^)]+)\)/)?.[1]
			?.trim() || `${baseCode}${suffix}`
	return { rawCode: rawInner, baseCode, suffix }
}

function parseCoordinate(raw, min, max) {
	const normalized = String(raw ?? '')
		.trim()
		.replace(',', '.')
	if (!normalized) return null
	const num = Number(normalized)
	if (!Number.isFinite(num) || num === 0 || num < min || num > max) return null
	return Number(num.toFixed(7))
}

function cleanAgencyRecord(raw) {
	const idCode = String(raw?.idCode ?? '')
		.trim()
		.replace(/^0+/, '')
	const latitude = parseCoordinate(raw?.LatitudeMap, -90, 90)
	const longitude = parseCoordinate(raw?.LongitudeMap, -180, 180)
	const name = String(raw?.Name ?? '')
		.replace(/\s+/g, ' ')
		.trim()
	const address = String(raw?.Address ?? '')
		.replace(/\s+/g, ' ')
		.trim()
	const estado = String(raw?.Estado ?? '')
		.replace(/\s+/g, ' ')
		.trim()
	const cityName = String(raw?.CityName ?? '')
		.replace(/\s+/g, ' ')
		.trim()

	return {
		idOffice: raw?.idOffice ?? null,
		idCode,
		name,
		address,
		estado,
		cityName,
		latitude,
		longitude,
		urlShort: raw?.URLGMShort ? String(raw.URLGMShort).trim() : null
	}
}

/**
 * Extracts and validates the BNC agencies JSON array from either raw HTML
 * (containing `LongitudeMap&quot;`) or a direct JSON array string.
 */
function parseBncAgenciesFromHtml(content) {
	const text = String(content || '')
	let rawArray = null

	const trimmed = text.trim()
	if (trimmed.startsWith('[')) {
		rawArray = JSON.parse(trimmed)
	} else {
		const idx = text.indexOf('LongitudeMap&quot;')
		if (idx === -1) {
			throw new Error('No se encontró el listado JSON embebido de agencias (LongitudeMap) en el HTML.')
		}
		const start = text.lastIndexOf('[', idx)
		const end = text.indexOf(']', idx)
		if (start === -1 || end === -1 || end <= start) {
			throw new Error('No se pudo delimitar el arreglo JSON de agencias en el HTML.')
		}
		const decoded = decodeHtmlEntities(text.slice(start, end + 1))
		rawArray = JSON.parse(decoded)
	}

	if (!Array.isArray(rawArray)) {
		throw new Error('El contenido extraído de agencias no es un arreglo válido.')
	}

	return rawArray.map(cleanAgencyRecord).filter(a => a.idCode && a.latitude !== null && a.longitude !== null)
}

function scoreCandidate(dbRow, candidate) {
	const dbNorm = normalizeText(`${dbRow.siteName || ''} ${dbRow.locationName || ''}`)
	const candNorm = normalizeText(candidate.name)
	const dbTokens = new Set(tokenizeSignificant(`${dbRow.siteName || ''} ${dbRow.locationName || ''}`))
	const candTokens = tokenizeSignificant(candidate.name)

	// Guard against subtle "taquilla" mismatch (e.g. "Taquilla interna" vs "Taquilla Hospital Universitario")
	const candHasTaquilla = /\btaquilla\b/i.test(candidate.name)
	const dbMentionsTaquilla = /\btaquilla\b/i.test(`${dbRow.siteName || ''} ${dbRow.locationName || ''}`)

	if (candTokens.length === 0) {
		return dbNorm && candNorm && (dbNorm.includes(candNorm) || candNorm.includes(dbNorm)) ? 0.5 : 0
	}

	let hits = 0
	for (const token of candTokens) {
		if (dbTokens.has(token)) {
			hits += 1
		}
	}
	let score = hits / candTokens.length

	if (candNorm && dbNorm.includes(candNorm)) {
		score += 0.35
	} else if (hits > 0 && candHasTaquilla && dbMentionsTaquilla) {
		score += 0.1
	}

	return Math.min(1, Number(score.toFixed(4)))
}

function disambiguateDuplicateCode(dbRow, candidates) {
	const scored = candidates
		.map(candidate => ({
			candidate,
			score: scoreCandidate(dbRow, candidate)
		}))
		.sort((a, b) => b.score - a.score)

	const top = scored[0]
	const second = scored[1]
	const margin = second ? Number((top.score - second.score).toFixed(4)) : top.score

	return {
		best: top?.candidate ?? null,
		score: top?.score ?? 0,
		margin,
		ranked: scored.map(s => ({
			idCode: s.candidate.idCode,
			idOffice: s.candidate.idOffice,
			name: s.candidate.name,
			score: s.score
		}))
	}
}

function matchDbLocationsWithBnc({ dbLocations, bncAgencies, codeAliases = {} }) {
	const effectiveAliases = { ...DEFAULT_CODE_ALIASES, ...codeAliases }
	const byCode = new Map()
	for (const agency of bncAgencies) {
		if (!byCode.has(agency.idCode)) byCode.set(agency.idCode, [])
		byCode.get(agency.idCode).push(agency)
	}

	const matched = []
	const needsReview = []
	const missingOperative = []
	const missingAlreadyClosed = []
	const skippedNonAgency = []

	for (const row of dbLocations) {
		if (String(row.typeOfSiteId) !== '2') {
			skippedNonAgency.push(row)
			continue
		}

		const extracted = extractAgencyCode(row.locationName)
		if (!extracted) {
			if (String(row.locationStatusId) === '1') {
				missingOperative.push({ ...row, reason: 'NO_CODE_IN_NAME' })
			} else {
				missingAlreadyClosed.push(row)
			}
			continue
		}

		const aliasTarget = effectiveAliases[extracted.baseCode]
		const lookupCode = aliasTarget ? String(aliasTarget).replace(/^0+/, '') : extracted.baseCode
		const matchTypeBase = aliasTarget ? 'alias' : 'code'
		const candidates = byCode.get(lookupCode) || []

		if (candidates.length === 0) {
			const entry = {
				...row,
				extractedCode: extracted.rawCode,
				baseCode: extracted.baseCode,
				reason: 'NOT_FOUND_IN_BNC_WEB'
			}
			if (String(row.locationStatusId) === '1') {
				missingOperative.push(entry)
			} else {
				missingAlreadyClosed.push(entry)
			}
			continue
		}

		if (candidates.length === 1) {
			matched.push({
				db: row,
				agency: candidates[0],
				matchType: matchTypeBase,
				extractedCode: extracted.rawCode,
				baseCode: extracted.baseCode,
				lookupCode,
				score: 1
			})
			continue
		}

		const disambiguated = disambiguateDuplicateCode(row, candidates)
		if (disambiguated.best && disambiguated.score >= 0.25 && disambiguated.margin >= 0.1) {
			matched.push({
				db: row,
				agency: disambiguated.best,
				matchType: `${matchTypeBase}_disambiguated`,
				extractedCode: extracted.rawCode,
				baseCode: extracted.baseCode,
				lookupCode,
				score: disambiguated.score
			})
		} else {
			needsReview.push({
				db: row,
				extractedCode: extracted.rawCode,
				baseCode: extracted.baseCode,
				lookupCode,
				reason: 'AMBIGUOUS_DUPLICATE_CODE',
				candidates: disambiguated.ranked
			})
		}
	}

	// Build site-level update map and detect conflicting coordinates sharing the same siteId
	const siteMap = new Map()
	const siteConflicts = []
	for (const item of matched) {
		const siteId = item.db.siteId
		if (!siteMap.has(siteId)) {
			siteMap.set(siteId, {
				siteId,
				siteName: item.db.siteName,
				currentLatitude: item.db.latitude === null ? null : Number(item.db.latitude),
				currentLongitude: item.db.longitude === null ? null : Number(item.db.longitude),
				currentAddress: item.db.address,
				newLatitude: item.agency.latitude,
				newLongitude: item.agency.longitude,
				newAddress: item.agency.address,
				matchType: item.matchType,
				bncCode: item.agency.idCode,
				bncName: item.agency.name,
				locationNames: [item.db.locationName]
			})
			continue
		}
		const existing = siteMap.get(siteId)
		existing.locationNames.push(item.db.locationName)
		const sameCoords =
			existing.newLatitude === item.agency.latitude && existing.newLongitude === item.agency.longitude
		if (!sameCoords) {
			siteConflicts.push({
				siteId,
				siteName: item.db.siteName,
				first: {
					bncCode: existing.bncCode,
					bncName: existing.bncName,
					lat: existing.newLatitude,
					lng: existing.newLongitude
				},
				second: {
					bncCode: item.agency.idCode,
					bncName: item.agency.name,
					lat: item.agency.latitude,
					lng: item.agency.longitude
				}
			})
		}
	}

	return {
		matched,
		needsReview,
		missingOperative,
		missingAlreadyClosed,
		skippedNonAgency,
		siteUpdates: [...siteMap.values()],
		siteConflicts
	}
}

module.exports = {
	DEFAULT_CODE_ALIASES,
	normalizeText,
	extractAgencyCode,
	parseBncAgenciesFromHtml,
	disambiguateDuplicateCode,
	matchDbLocationsWithBnc
}
