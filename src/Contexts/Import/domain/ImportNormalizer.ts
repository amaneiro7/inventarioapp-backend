import { CategoryValues } from '../../Category/Category/domain/CategoryOptions'
import { ImportAliasEntityType } from './ImportAliasEntityType'
import type {
	BrandCatalogItem,
	CatalogSuggestion,
	HardDriveCapacityCatalogItem,
	HardDriveTypeCatalogItem,
	LocationCatalogItem,
	ModelCatalogItem,
	OperatingSystemArqCatalogItem,
	OperatingSystemCatalogItem,
	ProcessorCatalogItem
} from './DeviceImportTypes'

export interface MatchResult {
	id: string | null
	label: string | null
	matchedBy: 'alias' | 'exact' | 'rule' | 'subnet' | 'fuzzy' | null
	confidence: number
	suggestions: CatalogSuggestion[]
}

export type AliasLookupMap = Map<ImportAliasEntityType, Map<string, string>>

const VALID_RAM_STEPS = new Set<number>([0.125, 0.25, 0.5, 1, 2, 4, 8, 16, 32])

const GENERIC_PLACEHOLDERS = new Set<string>([
	'',
	'0',
	'n/a',
	'na',
	'none',
	'null',
	'oem',
	'invalid',
	'default string',
	'system serial number',
	'system manufacturer',
	'system product name',
	'lenovo product',
	'to be filled by o.e.m.',
	'to be filled by oem'
])

const BRAND_SYNONYMS: Record<string, string> = {
	'hewlett-packard': 'hp',
	'hewlett packard': 'hp',
	hp: 'hp',
	lenovo: 'lenovo'
}

const HARD_DRIVE_EQUIVALENTS_GB: Record<number, number> = {
	60: 64,
	62: 64,
	128: 120,
	240: 250,
	256: 250,
	480: 500,
	512: 500,
	960: 1000,
	1024: 1000,
	1920: 2000,
	2048: 2000,
	3840: 4000,
	4096: 4000
}

const SSD_TYPICAL_CAPACITIES_GB = new Set<number>([120, 128, 240, 256, 480, 512, 960, 1024, 1920, 2048, 3840, 4096])
const LIKELY_SSD_REPORTED_GB = new Set<number>([128, 240, 256, 480, 512, 960, 1024, 1920, 2048, 3840, 4096])
const EMMC_TYPICAL_CAPACITIES_GB = new Set<number>([60, 62, 64])
const HDD_TYPICAL_CAPACITIES_GB = new Set<number>([80, 160, 250, 320, 500, 1000, 2000, 4000])

export function isLikelySsdCapacity(gb: number | null | undefined): boolean {
	if (gb === null || gb === undefined || !Number.isFinite(gb)) return false
	return LIKELY_SSD_REPORTED_GB.has(gb)
}

export function isSolidStateHardDriveTypeName(name: string | null | undefined): boolean {
	if (!name) return false
	const norm = normalizeText(name)
	return norm.includes('sdd') || norm.includes('ssd') || norm.includes('emmc')
}

export function padRamModulesToSlots(modules: number[], slotCount?: number | null): number[] {
	if (slotCount && Number.isInteger(slotCount) && slotCount > modules.length) {
		return [...modules, ...new Array<number>(slotCount - modules.length).fill(0)]
	}
	return [...modules]
}

export function hasSameInstalledRamModules(existingRam: number[], incomingModules: number[]): boolean {
	const existingInstalled = existingRam
		.map(Number)
		.filter(v => Number.isFinite(v) && v > 0)
		.sort((a, b) => a - b)
	const incomingInstalled = incomingModules
		.map(Number)
		.filter(v => Number.isFinite(v) && v > 0)
		.sort((a, b) => a - b)
	if (existingInstalled.length !== incomingInstalled.length) return false
	return existingInstalled.every((value, idx) => value === incomingInstalled[idx])
}

const KNOWN_CPU_COLLECTIONS = [
	'core 2 quad',
	'core 2 duo',
	'dual-core',
	'dual core',
	'core i9',
	'core i7',
	'core i5',
	'core i3',
	'pentium',
	'celeron',
	'xeon',
	'ryzen 9',
	'ryzen 7',
	'ryzen 5',
	'ryzen 3',
	'athlon',
	'i9',
	'i7',
	'i5',
	'i3'
]

export function normalizeText(value: string): string {
	return value
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/\s+/g, ' ')
		.trim()
}

export function normalizeAliasKey(value: string): string {
	return normalizeText(value)
}

export function escapeRegex(value: string): string {
	return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * @description Compares two normalized strings treating `?` characters in `sourceWithQ`
 * (caused by lost accents / mojibake in PowerShell exports) as single-character wildcards.
 */
export function matchesWithQuestionWildcard(sourceWithQ: string, target: string): boolean {
	const normSource = normalizeText(sourceWithQ)
	const normTarget = normalizeText(target)
	if (!normSource.includes('?')) {
		return normSource === normTarget
	}
	const pattern = normSource.split('?').map(escapeRegex).join('.')
	return new RegExp(`^${pattern}$`).test(normTarget)
}

export function levenshteinDistance(a: string, b: string): number {
	const m = a.length
	const n = b.length
	if (m === 0) return n
	if (n === 0) return m

	const prev = new Array<number>(n + 1)
	const curr = new Array<number>(n + 1)
	for (let j = 0; j <= n; j++) prev[j] = j

	for (let i = 1; i <= m; i++) {
		curr[0] = i
		for (let j = 1; j <= n; j++) {
			const cost = a[i - 1] === b[j - 1] ? 0 : 1
			curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost)
		}
		for (let j = 0; j <= n; j++) prev[j] = curr[j]
	}

	return prev[n]
}

export function levenshteinSimilarity(a: string, b: string): number {
	const normA = normalizeText(a)
	const normB = normalizeText(b)
	if (!normA && !normB) return 1
	if (!normA || !normB) return 0
	if (normA === normB) return 1
	const maxLen = Math.max(normA.length, normB.length)
	const distance = levenshteinDistance(normA, normB)
	return Number(((maxLen - distance) / maxLen).toFixed(4))
}

function wildcardAwareSimilarity(source: string, target: string): number {
	const normSource = normalizeText(source)
	const normTarget = normalizeText(target)
	if (!normSource || !normTarget) return 0
	if (normSource === normTarget || matchesWithQuestionWildcard(normSource, normTarget)) {
		return 1
	}
	return levenshteinSimilarity(normSource.replace(/\?/g, ''), normTarget)
}

function buildTopSuggestions<T extends { id: string }>(
	query: string,
	items: T[],
	getLabel: (item: T) => string,
	limit = 3
): CatalogSuggestion[] {
	const normQuery = normalizeText(query)
	if (!normQuery) return []

	return items
		.map(item => {
			const label = getLabel(item)
			return {
				id: item.id,
				label,
				confidence: wildcardAwareSimilarity(normQuery, label)
			}
		})
		.filter(suggestion => suggestion.confidence >= 0.25)
		.sort((a, b) => b.confidence - a.confidence)
		.slice(0, limit)
}

function lookupAlias(aliasMap: AliasLookupMap, entityType: ImportAliasEntityType, rawValue: string): string | null {
	const map = aliasMap.get(entityType)
	if (!map) return null
	const key = normalizeAliasKey(rawValue)
	return map.get(key) ?? null
}

function unmatched(suggestions: CatalogSuggestion[] = []): MatchResult {
	return {
		id: null,
		label: null,
		matchedBy: null,
		confidence: 0,
		suggestions
	}
}

export function isGenericPlaceholder(value: string | null | undefined): boolean {
	if (value === null || value === undefined) return true
	const normalized = normalizeText(String(value))
	return GENERIC_PLACEHOLDERS.has(normalized)
}

export function extractAgencyCode(locationName: string): string | null {
	const match = locationName.match(/agencia\s*\((\d{2,4})\)/i)
	if (!match) return null
	return match[1].padStart(3, '0')
}

export function stripDomainPrefix(usuario: string | null | undefined): string | null {
	if (!usuario) return null
	const trimmed = String(usuario).trim()
	if (!trimmed) return null
	const parts = trimmed.split(/[\\/]/)
	const username = parts[parts.length - 1].trim().toLowerCase()
	return username || null
}

export function parseRamModules(
	ramModulos: string | number | null | undefined,
	ramTotal?: number | string | null
): { modules: number[]; valid: boolean; reason?: string } {
	const raw = ramModulos !== null && ramModulos !== undefined ? String(ramModulos).trim() : ''

	if (raw) {
		const parts = raw
			.split(/[_\s+,;/]+/)
			.map(part => part.trim())
			.filter(Boolean)
		if (parts.length === 0) {
			return { modules: [], valid: false, reason: 'No se pudieron leer los módulos de RAM.' }
		}
		const modules: number[] = []
		for (const part of parts) {
			const num = Number(part)
			if (!Number.isFinite(num) || !VALID_RAM_STEPS.has(num)) {
				return {
					modules: [],
					valid: false,
					reason: `Módulo de RAM inválido (${part} GB) en "${raw}".`
				}
			}
			modules.push(num)
		}
		return { modules, valid: true }
	}

	const total = ramTotal !== null && ramTotal !== undefined ? Number(ramTotal) : Number.NaN
	if (Number.isFinite(total) && total > 0 && VALID_RAM_STEPS.has(total)) {
		return { modules: [total], valid: true }
	}

	return { modules: [], valid: false, reason: 'RAM vacía o no coincide con un tamaño de módulo válido.' }
}

export function mapDeviceTypeToCategoryId(tipo: string | null | undefined): string | null {
	if (!tipo) return null
	const normalized = normalizeText(String(tipo))
	if (normalized === 'desktop' || normalized === 'pc' || normalized === 'computadora') {
		return CategoryValues.COMPUTADORAS
	}
	if (normalized === 'laptop' || normalized === 'notebook' || normalized === 'portatil') {
		return CategoryValues.LAPTOPS
	}
	if (normalized === 'all in one' || normalized === 'all-in-one' || normalized === 'aio') {
		return CategoryValues.ALLINONE
	}
	if (normalized === 'server' || normalized === 'servidor') {
		return CategoryValues.SERVIDORES
	}
	return null
}

export function buildExpectedOsName(
	sistemaOperativo: string | null | undefined,
	versionSo: string | number | null | undefined
): string | null {
	if (!sistemaOperativo) return null
	const cleanedOs = normalizeText(String(sistemaOperativo)).replace(/^microsoft\s+/i, '')
	const cleanedVersion = versionSo !== null && versionSo !== undefined ? String(versionSo).trim().toUpperCase() : ''

	if (cleanedOs.includes('windows 10')) {
		return cleanedVersion ? `Windows 10 ${cleanedVersion}` : 'Windows 10'
	}
	if (cleanedOs.includes('windows 11')) {
		return cleanedVersion ? `Windows 11 ${cleanedVersion}` : 'Windows 11'
	}
	if (cleanedOs.includes('windows 8.1')) {
		return 'Windows 8.1'
	}
	if (cleanedOs.includes('windows 8')) {
		return 'Windows 8'
	}
	if (cleanedOs.includes('windows 7')) {
		return 'Windows 7'
	}

	const withoutPrefix = String(sistemaOperativo)
		.trim()
		.replace(/^Microsoft\s+/i, '')
	return cleanedVersion ? `${withoutPrefix} ${cleanedVersion}` : withoutPrefix
}

function ipv4ToInt(ip: string): number | null {
	const match = ip.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/)
	if (!match) return null
	const octets = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])]
	if (octets.some(o => !Number.isInteger(o) || o < 0 || o > 255)) return null
	return (((octets[0] << 24) >>> 0) + (octets[1] << 16) + (octets[2] << 8) + octets[3]) >>> 0
}

export function ipMatchesLocationSubnet(
	ipAddress: string,
	locationSubnet: string
): { matched: boolean; prefixLength: number } {
	const ipInt = ipv4ToInt(ipAddress)
	if (ipInt === null) return { matched: false, prefixLength: 0 }

	const rawSubnet = locationSubnet.trim()
	if (!rawSubnet) return { matched: false, prefixLength: 0 }

	const parts = rawSubnet.split('/')
	if (parts.length > 2) return { matched: false, prefixLength: 0 }

	const subnetInt = ipv4ToInt(parts[0])
	if (subnetInt === null) return { matched: false, prefixLength: 0 }

	const prefixLength = parts.length === 2 ? Number(parts[1]) : 24
	if (!Number.isInteger(prefixLength) || prefixLength < 0 || prefixLength > 32) {
		return { matched: false, prefixLength: 0 }
	}

	const mask = prefixLength === 0 ? 0 : (~0 << (32 - prefixLength)) >>> 0
	const matched = (ipInt & mask) >>> 0 === (subnetInt & mask) >>> 0
	return { matched, prefixLength }
}

function findLocationsMatchingSubnet(
	ipAddress: string | null | undefined,
	locations: LocationCatalogItem[]
): LocationCatalogItem[] {
	if (!ipAddress || !ipAddress.trim()) return []

	let bestPrefix = -1
	let matches: LocationCatalogItem[] = []
	for (const loc of locations) {
		if (!loc.subnet) continue
		const result = ipMatchesLocationSubnet(ipAddress, loc.subnet)
		if (!result.matched) continue
		if (result.prefixLength > bestPrefix) {
			bestPrefix = result.prefixLength
			matches = [loc]
		} else if (result.prefixLength === bestPrefix) {
			matches.push(loc)
		}
	}

	return matches
}

export function matchLocation(
	raw: string | null | undefined,
	locations: LocationCatalogItem[],
	aliasMap: AliasLookupMap,
	ipAddress?: string | null
): MatchResult {
	const trimmedRaw = raw?.trim() ?? ''

	// 1. Alias persistido / inline
	if (trimmedRaw) {
		const aliasTargetId = lookupAlias(aliasMap, ImportAliasEntityType.LOCATION, trimmedRaw)
		if (aliasTargetId) {
			const target = locations.find(loc => loc.id === aliasTargetId)
			if (target) {
				return { id: target.id, label: target.name, matchedBy: 'alias', confidence: 1, suggestions: [] }
			}
		}

		// 2. Match exacto normalizado
		const normRaw = normalizeText(trimmedRaw)
		const exact = locations.find(loc => normalizeText(loc.name) === normRaw)
		if (exact) {
			return { id: exact.id, label: exact.name, matchedBy: 'exact', confidence: 1, suggestions: [] }
		}

		// 3. Match exacto con comodín `?`
		if (normRaw.includes('?')) {
			const wildcardMatches = locations.filter(loc => matchesWithQuestionWildcard(normRaw, loc.name))
			if (wildcardMatches.length === 1) {
				const target = wildcardMatches[0]
				return { id: target.id, label: target.name, matchedBy: 'rule', confidence: 0.99, suggestions: [] }
			}
		}

		// 4. Match por código de agencia `Agencia (xxx)`
		const agencyCode = extractAgencyCode(trimmedRaw)
		if (agencyCode) {
			const sameAgency = locations.filter(loc => extractAgencyCode(loc.name) === agencyCode)
			if (sameAgency.length === 1) {
				const target = sameAgency[0]
				return { id: target.id, label: target.name, matchedBy: 'rule', confidence: 0.98, suggestions: [] }
			}
			if (sameAgency.length > 1) {
				// 4a. Desambiguar entre sedes de la misma agencia por IP vs subnet
				const subnetInAgency = findLocationsMatchingSubnet(ipAddress, sameAgency)
				if (subnetInAgency.length === 1) {
					const target = subnetInAgency[0]
					return { id: target.id, label: target.name, matchedBy: 'subnet', confidence: 0.98, suggestions: [] }
				}

				// 4b. Desambiguar con comodín `?`
				const wildcardInAgency = normRaw.includes('?')
					? sameAgency.filter(loc => matchesWithQuestionWildcard(normRaw, loc.name))
					: []
				if (wildcardInAgency.length === 1) {
					const target = wildcardInAgency[0]
					return { id: target.id, label: target.name, matchedBy: 'rule', confidence: 0.97, suggestions: [] }
				}

				// 4c. Desambiguar por similitud Levenshtein
				const scored = sameAgency
					.map(loc => ({ loc, score: wildcardAwareSimilarity(trimmedRaw, loc.name) }))
					.sort((a, b) => b.score - a.score)

				if (scored[0].score >= 0.72 && (scored.length === 1 || scored[0].score - scored[1].score >= 0.05)) {
					return {
						id: scored[0].loc.id,
						label: scored[0].loc.name,
						matchedBy: 'fuzzy',
						confidence: scored[0].score,
						suggestions: []
					}
				}

				return unmatched(
					scored.slice(0, 3).map(({ loc, score }) => ({
						id: loc.id,
						label: loc.name,
						confidence: score
					}))
				)
			}
		}
	}

	// 5. Fallback por IP vs locations.subnet (cubre Sede Administrativa o ubicaciones vacías/no estandarizadas)
	const subnetMatches = findLocationsMatchingSubnet(ipAddress, locations)
	if (subnetMatches.length === 1) {
		const target = subnetMatches[0]
		return { id: target.id, label: target.name, matchedBy: 'subnet', confidence: 0.96, suggestions: [] }
	}
	if (subnetMatches.length > 1) {
		if (trimmedRaw) {
			const scoredSubnet = subnetMatches
				.map(loc => ({ loc, score: wildcardAwareSimilarity(trimmedRaw, loc.name) }))
				.sort((a, b) => b.score - a.score)

			if (scoredSubnet[0].score >= 0.6 && scoredSubnet[0].score - scoredSubnet[1].score >= 0.05) {
				return {
					id: scoredSubnet[0].loc.id,
					label: scoredSubnet[0].loc.name,
					matchedBy: 'subnet',
					confidence: 0.92,
					suggestions: []
				}
			}
		}

		return unmatched(
			subnetMatches.slice(0, 3).map(loc => ({
				id: loc.id,
				label: loc.name,
				confidence: 0.85
			}))
		)
	}

	// 6. Sugerencias por similitud de nombre
	return unmatched(trimmedRaw ? buildTopSuggestions(trimmedRaw, locations, loc => loc.name) : [])
}

export function matchBrand(
	raw: string | null | undefined,
	brands: BrandCatalogItem[],
	aliasMap: AliasLookupMap
): MatchResult {
	if (isGenericPlaceholder(raw)) return unmatched()
	const value = String(raw).trim()

	const aliasTargetId = lookupAlias(aliasMap, ImportAliasEntityType.BRAND, value)
	if (aliasTargetId) {
		const target = brands.find(b => b.id === aliasTargetId)
		if (target) {
			return { id: target.id, label: target.name, matchedBy: 'alias', confidence: 1, suggestions: [] }
		}
	}

	const normRaw = normalizeText(value)
	const synonym = BRAND_SYNONYMS[normRaw] ?? normRaw
	const exact = brands.find(b => {
		const bNorm = normalizeText(b.name)
		return bNorm === normRaw || bNorm === synonym
	})
	if (exact) {
		return {
			id: exact.id,
			label: exact.name,
			matchedBy: normalizeText(exact.name) === normRaw ? 'exact' : 'rule',
			confidence: 1,
			suggestions: []
		}
	}

	return unmatched(buildTopSuggestions(value, brands, b => b.name))
}

export function matchModel(
	raw: string | null | undefined,
	brandId: string | null,
	categoryId: string | null,
	models: ModelCatalogItem[],
	aliasMap: AliasLookupMap
): MatchResult {
	if (isGenericPlaceholder(raw)) return unmatched()
	const value = String(raw).trim()

	const aliasTargetId = lookupAlias(aliasMap, ImportAliasEntityType.MODEL, value)
	if (aliasTargetId) {
		const target = models.find(m => m.id === aliasTargetId)
		if (target) {
			return { id: target.id, label: target.name, matchedBy: 'alias', confidence: 1, suggestions: [] }
		}
	}

	const scopedModels = models.filter(m => {
		if (brandId && m.brandId !== brandId) return false
		if (categoryId && m.categoryId !== categoryId) return false
		return true
	})
	const pool = scopedModels.length > 0 ? scopedModels : models
	const normRaw = normalizeText(value)

	const exact = pool.find(m => normalizeText(m.name) === normRaw)
	if (exact) {
		return { id: exact.id, label: exact.name, matchedBy: 'exact', confidence: 1, suggestions: [] }
	}

	// Intento removiendo sufijo redundante "PC" / "Desktop PC" / "Notebook PC"
	const strippedRaw = normRaw
		.replace(/\s+(desktop|notebook|all[- ]in[- ]one)\s+pc$/i, '')
		.replace(/\s+pc$/i, '')
		.trim()
	if (strippedRaw !== normRaw) {
		const ruleMatches = pool.filter(m => {
			const mNorm = normalizeText(m.name)
				.replace(/\s+(desktop|notebook|all[- ]in[- ]one)\s+pc$/i, '')
				.replace(/\s+pc$/i, '')
				.trim()
			return mNorm === strippedRaw
		})
		if (ruleMatches.length === 1) {
			const target = ruleMatches[0]
			return { id: target.id, label: target.name, matchedBy: 'rule', confidence: 0.94, suggestions: [] }
		}
	}

	// Si no hubo match en el scope de marca+categoría, intentar exacto global para sugerir
	const globalExact = models.find(m => normalizeText(m.name) === normRaw)
	if (globalExact && !brandId && !categoryId) {
		return { id: globalExact.id, label: globalExact.name, matchedBy: 'exact', confidence: 1, suggestions: [] }
	}

	return unmatched(buildTopSuggestions(value, pool, m => m.name))
}

function cleanCpuText(raw: string): string {
	return normalizeText(raw)
		.replace(/\(r\)|\(tm\)/gi, '')
		.replace(/\s+/g, ' ')
		.trim()
}

function containsWholeModelToken(cleanedCpu: string, numberModel: string): boolean {
	const normModel = normalizeText(numberModel)
	if (!normModel || normModel.length < 2) return false
	const pattern = `(?:^|[^a-z0-9])${escapeRegex(normModel)}(?:$|[^a-z0-9])`
	return new RegExp(pattern, 'i').test(cleanedCpu)
}

function extractCpuFrequency(cleanedCpu: string): string | null {
	const match = cleanedCpu.match(/(\d+(?:\.\d+)?)\s*ghz/i)
	return match ? Number(match[1]).toFixed(2) : null
}

function extractCpuCollection(cleanedCpu: string): string | null {
	for (const collection of KNOWN_CPU_COLLECTIONS) {
		if (cleanedCpu.includes(collection)) {
			return collection
		}
	}
	return null
}

export function matchProcessor(
	raw: string | null | undefined,
	processors: ProcessorCatalogItem[],
	aliasMap: AliasLookupMap
): MatchResult {
	if (!raw || !raw.trim()) return unmatched()
	const value = String(raw).trim()

	// 1. Alias persistido / inline
	const aliasTargetId = lookupAlias(aliasMap, ImportAliasEntityType.PROCESSOR, value)
	if (aliasTargetId) {
		const target = processors.find(p => p.id === aliasTargetId)
		if (target) {
			return { id: target.id, label: target.name, matchedBy: 'alias', confidence: 1, suggestions: [] }
		}
	}

	const normRaw = normalizeText(value)
	// 2. Exacto normalizado sobre processor.name (espacios múltiples colapsados)
	const exact = processors.find(p => normalizeText(p.name) === normRaw)
	if (exact) {
		return { id: exact.id, label: exact.name, matchedBy: 'exact', confidence: 1, suggestions: [] }
	}

	const cleanedRaw = cleanCpuText(value)
	const cleanedExact = processors.find(p => cleanCpuText(p.name) === cleanedRaw)
	if (cleanedExact) {
		return { id: cleanedExact.id, label: cleanedExact.name, matchedBy: 'rule', confidence: 0.99, suggestions: [] }
	}

	// 3. Match por numberModel como token completo (priorizando el más largo / específico)
	const modelMatches = processors
		.filter(p => p.numberModel && containsWholeModelToken(cleanedRaw, p.numberModel))
		.sort((a, b) => normalizeText(b.numberModel).length - normalizeText(a.numberModel).length)

	if (modelMatches.length > 0) {
		const longestLen = normalizeText(modelMatches[0].numberModel).length
		const topMatches = modelMatches.filter(p => normalizeText(p.numberModel).length === longestLen)
		if (topMatches.length === 1) {
			const target = topMatches[0]
			return { id: target.id, label: target.name, matchedBy: 'rule', confidence: 0.95, suggestions: [] }
		}
		// Desambiguar por frecuencia si hay más de un CPU con igual numberModel
		const freq = extractCpuFrequency(cleanedRaw)
		if (freq) {
			const byFreq = topMatches.filter(p => {
				const pFreq = extractCpuFrequency(normalizeText(p.frequency))
				return pFreq === freq || normalizeText(p.frequency).includes(freq)
			})
			if (byFreq.length === 1) {
				const target = byFreq[0]
				return { id: target.id, label: target.name, matchedBy: 'rule', confidence: 0.93, suggestions: [] }
			}
		}
		return unmatched(
			topMatches.slice(0, 3).map(p => ({
				id: p.id,
				label: p.name,
				confidence: 0.85
			}))
		)
	}

	// 4. Match por colección + frecuencia
	const collection = extractCpuCollection(cleanedRaw)
	const freq = extractCpuFrequency(cleanedRaw)
	if (collection && freq) {
		const candidates = processors.filter(p => {
			const pText = cleanCpuText(`${p.productCollection} ${p.name}`)
			const pFreq = extractCpuFrequency(normalizeText(p.frequency)) ?? extractCpuFrequency(pText)
			return pText.includes(collection) && pFreq === freq
		})
		if (candidates.length === 1) {
			const target = candidates[0]
			return { id: target.id, label: target.name, matchedBy: 'rule', confidence: 0.85, suggestions: [] }
		}
		if (candidates.length > 1) {
			return unmatched(
				candidates.slice(0, 3).map(p => ({
					id: p.id,
					label: p.name,
					confidence: 0.7
				}))
			)
		}
	}

	return unmatched(buildTopSuggestions(cleanedRaw, processors, p => p.name))
}

export function matchOperatingSystem(
	rawOs: string | null | undefined,
	rawVersion: string | number | null | undefined,
	operatingSystems: OperatingSystemCatalogItem[],
	aliasMap: AliasLookupMap
): MatchResult {
	const expected = buildExpectedOsName(rawOs, rawVersion)
	const combinedRaw = [rawOs, rawVersion].filter(Boolean).join(' ').trim()
	if (!expected && !combinedRaw) return unmatched()

	// 1. Alias sobre expected o raw combinado
	for (const candidateKey of [expected, combinedRaw]) {
		if (!candidateKey) continue
		const aliasTargetId = lookupAlias(aliasMap, ImportAliasEntityType.OPERATING_SYSTEM, candidateKey)
		if (aliasTargetId) {
			const target = operatingSystems.find(os => os.id === aliasTargetId)
			if (target) {
				return { id: target.id, label: target.name, matchedBy: 'alias', confidence: 1, suggestions: [] }
			}
		}
	}

	if (expected) {
		const normExpected = normalizeText(expected)
		// 2. Match exacto normalizado sobre operatingSystem.name
		const exact = operatingSystems.find(os => normalizeText(os.name) === normExpected)
		if (exact) {
			return { id: exact.id, label: exact.name, matchedBy: 'exact', confidence: 1, suggestions: [] }
		}

		// 3. Fallback por familia (Windows 10 / Windows 11) + version
		const cleanVersion = rawVersion !== null && rawVersion !== undefined ? normalizeText(String(rawVersion)) : ''
		if (cleanVersion && (normExpected.startsWith('windows 10') || normExpected.startsWith('windows 11'))) {
			const familyPrefix = normExpected.startsWith('windows 11') ? 'windows 11' : 'windows 10'
			const byVersion = operatingSystems.filter(
				os => normalizeText(os.name).includes(familyPrefix) && normalizeText(os.version) === cleanVersion
			)
			if (byVersion.length === 1) {
				const target = byVersion[0]
				return { id: target.id, label: target.name, matchedBy: 'rule', confidence: 0.96, suggestions: [] }
			}
		}
	}

	return unmatched(buildTopSuggestions(expected ?? combinedRaw, operatingSystems, os => os.name))
}

export function matchOperatingSystemArq(
	rawArq: string | null | undefined,
	arqs: OperatingSystemArqCatalogItem[],
	aliasMap: AliasLookupMap
): MatchResult {
	if (!rawArq || !rawArq.trim()) return unmatched()
	const value = String(rawArq).trim()

	const aliasTargetId = lookupAlias(aliasMap, ImportAliasEntityType.OPERATING_SYSTEM_ARQ, value)
	if (aliasTargetId) {
		const target = arqs.find(a => a.id === aliasTargetId)
		if (target) {
			return { id: target.id, label: target.name, matchedBy: 'alias', confidence: 1, suggestions: [] }
		}
	}

	const normRaw = normalizeText(value)
	const exact = arqs.find(a => normalizeText(a.name) === normRaw)
	if (exact) {
		return { id: exact.id, label: exact.name, matchedBy: 'exact', confidence: 1, suggestions: [] }
	}

	const wants64 = /\b64\b/.test(normRaw) || normRaw.includes('x64')
	const wants32 = /\b32\b/.test(normRaw) || normRaw.includes('x86')
	if (wants64 || wants32) {
		const byBits = arqs.find(a => {
			const name = normalizeText(a.name)
			return wants64 ? /\b64\b/.test(name) || name.includes('x64') : /\b32\b/.test(name) || name.includes('x86')
		})
		if (byBits) {
			return { id: byBits.id, label: byBits.name, matchedBy: 'rule', confidence: 0.98, suggestions: [] }
		}
	}

	return unmatched(buildTopSuggestions(value, arqs, a => a.name))
}

function parseCapacityGb(value: string | number): number | null {
	const text = normalizeText(String(value))
	const tbMatch = text.match(/(\d+(?:\.\d+)?)\s*tb/)
	if (tbMatch) {
		return Math.round(Number(tbMatch[1]) * 1000)
	}
	const gbMatch = text.match(/(\d+(?:\.\d+)?)\s*(?:gb)?/)
	if (gbMatch) {
		const num = Number(gbMatch[1])
		return Number.isFinite(num) ? num : null
	}
	return null
}

export function matchHardDriveCapacity(
	rawHdd: number | string | null | undefined,
	capacities: HardDriveCapacityCatalogItem[],
	aliasMap: AliasLookupMap
): MatchResult {
	if (rawHdd === null || rawHdd === undefined || String(rawHdd).trim() === '') return unmatched()
	const rawText = String(rawHdd).trim()

	const aliasTargetId = lookupAlias(aliasMap, ImportAliasEntityType.HARD_DRIVE_CAPACITY, rawText)
	if (aliasTargetId) {
		const target = capacities.find(c => c.id === aliasTargetId)
		if (target) {
			return { id: target.id, label: target.name, matchedBy: 'alias', confidence: 1, suggestions: [] }
		}
	}

	const gb = parseCapacityGb(rawText)
	if (gb === null || gb <= 0) {
		return unmatched()
	}

	const exact = capacities.find(c => {
		const cGb = parseCapacityGb(c.name)
		return cGb !== null && cGb === gb
	})
	if (exact) {
		return { id: exact.id, label: exact.name, matchedBy: 'exact', confidence: 1, suggestions: [] }
	}

	const equivalentGb = HARD_DRIVE_EQUIVALENTS_GB[gb]
	if (equivalentGb !== undefined) {
		const equivalentMatch = capacities.find(c => {
			const cGb = parseCapacityGb(c.name)
			return cGb !== null && cGb === equivalentGb
		})
		if (equivalentMatch) {
			return {
				id: equivalentMatch.id,
				label: equivalentMatch.name,
				matchedBy: 'rule',
				confidence: 0.95,
				suggestions: []
			}
		}
	}

	const suggestions = capacities
		.map(c => {
			const cGb = parseCapacityGb(c.name)
			if (cGb === null) return null
			const diff = Math.abs(cGb - gb)
			const max = Math.max(cGb, gb, 1)
			const confidence = Number(Math.max(0, 1 - diff / max).toFixed(4))
			return { id: c.id, label: c.name, confidence }
		})
		.filter((item): item is CatalogSuggestion => item !== null && item.confidence >= 0.4)
		.sort((a, b) => b.confidence - a.confidence)
		.slice(0, 3)

	return unmatched(suggestions)
}

function findSsdM2Type(hardDriveTypes: HardDriveTypeCatalogItem[]): HardDriveTypeCatalogItem | undefined {
	return hardDriveTypes.find(t => {
		const name = normalizeText(t.name)
		return name.includes('m.2') || name.includes('m2')
	})
}

function findSsdPlainType(hardDriveTypes: HardDriveTypeCatalogItem[]): HardDriveTypeCatalogItem | undefined {
	return (
		hardDriveTypes.find(t => {
			const name = normalizeText(t.name)
			return (name.includes('sdd') || name.includes('ssd')) && !name.includes('m.2') && !name.includes('m2')
		}) ?? hardDriveTypes.find(t => normalizeText(t.name).includes('sdd') || normalizeText(t.name).includes('ssd'))
	)
}

function findEmmcType(hardDriveTypes: HardDriveTypeCatalogItem[]): HardDriveTypeCatalogItem | undefined {
	return hardDriveTypes.find(t => normalizeText(t.name).includes('emmc'))
}

function findHddType(hardDriveTypes: HardDriveTypeCatalogItem[]): HardDriveTypeCatalogItem | undefined {
	return hardDriveTypes.find(t => normalizeText(t.name).includes('hdd'))
}

export function inferDefaultHardDriveTypeId(
	hddGb: number | null,
	hardDriveTypes: HardDriveTypeCatalogItem[],
	explicitDefaultId?: string | null,
	categoryId?: string | null
): string | null {
	if (explicitDefaultId) {
		const exists = hardDriveTypes.find(t => t.id === explicitDefaultId)
		if (exists) return exists.id
	}
	if (hardDriveTypes.length === 0) return null

	if (hddGb !== null && EMMC_TYPICAL_CAPACITIES_GB.has(hddGb)) {
		const emmc = findEmmcType(hardDriveTypes) ?? findSsdPlainType(hardDriveTypes)
		if (emmc) return emmc.id
	}
	if (hddGb !== null && SSD_TYPICAL_CAPACITIES_GB.has(hddGb)) {
		const preferred =
			categoryId === CategoryValues.LAPTOPS
				? (findSsdM2Type(hardDriveTypes) ?? findSsdPlainType(hardDriveTypes))
				: (findSsdPlainType(hardDriveTypes) ?? findSsdM2Type(hardDriveTypes))
		if (preferred) return preferred.id
	}
	if (hddGb !== null && HDD_TYPICAL_CAPACITIES_GB.has(hddGb)) {
		const hdd = findHddType(hardDriveTypes)
		if (hdd) return hdd.id
	}

	return hardDriveTypes[0].id
}
