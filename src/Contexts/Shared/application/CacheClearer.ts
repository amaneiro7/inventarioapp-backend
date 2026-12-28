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

	async run(pattern?: string): Promise<void> {
		const normalizedPattern = pattern?.trim()
		if (normalizedPattern) {
			if (CacheClearer.PROTECTED_PREFIXES.some(prefix => normalizedPattern.toLowerCase().startsWith(prefix))) {
				throw new InvalidArgumentError('No está permitido limpiar claves protegidas de seguridad (denylist).')
			}
			await this.cacheRepository.delByPattern(normalizedPattern, CacheClearer.PROTECTED_PREFIXES)
		} else {
			await this.cacheRepository.delByPattern('*', CacheClearer.PROTECTED_PREFIXES)
		}
	}
}
