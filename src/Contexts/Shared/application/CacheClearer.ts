import { InvalidArgumentError } from '../domain/errors/ApiError'
import { type CacheRepository } from '../domain/CacheRepository'

/**
 * @description Caso de Uso para limpiar el caché.
 * Orquesta la lógica de limpieza sin importar el motor de persistencia (Redis, memoria, etc).
 */
export class CacheClearer {
	private static readonly PROTECTED_PREFIXES = ['denylist:']
	private readonly cacheRepository: CacheRepository

	constructor({ cacheRepository }: { cacheRepository: CacheRepository }) {
		this.cacheRepository = cacheRepository
	}

	async run(patternOrPatterns?: string | string[]): Promise<void> {
		const rawPatterns = Array.isArray(patternOrPatterns)
			? patternOrPatterns
			: patternOrPatterns
				? [patternOrPatterns]
				: []

		const normalizedPatterns = Array.from(new Set(rawPatterns.map(item => item.trim()).filter(Boolean)))

		if (normalizedPatterns.length === 0) {
			await this.cacheRepository.delByPattern('*', CacheClearer.PROTECTED_PREFIXES)
			return
		}

		for (const pattern of normalizedPatterns) {
			if (CacheClearer.PROTECTED_PREFIXES.some(prefix => pattern.toLowerCase().startsWith(prefix))) {
				throw new InvalidArgumentError('No está permitido limpiar claves protegidas de seguridad (denylist).')
			}
		}

		await Promise.all(
			normalizedPatterns.map(pattern =>
				this.cacheRepository.delByPattern(pattern, CacheClearer.PROTECTED_PREFIXES)
			)
		)
	}
}
