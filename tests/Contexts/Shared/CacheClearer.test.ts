import { CacheClearer } from '../../../src/Contexts/Shared/application/CacheClearer'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { type CacheRepository } from '../../../src/Contexts/Shared/domain/CacheRepository'

describe('CacheClearer', () => {
	const createRepo = (): jest.Mocked<CacheRepository> =>
		({
			delByPattern: jest.fn().mockResolvedValue(undefined)
		}) as unknown as jest.Mocked<CacheRepository>

	it('should clear all non-protected cache when no pattern is provided', async () => {
		const cacheRepository = createRepo()
		const clearer = new CacheClearer({ cacheRepository })

		await clearer.run()

		expect(cacheRepository.delByPattern).toHaveBeenCalledWith('*', ['denylist:'])
	})

	it('should clear a single pattern string', async () => {
		const cacheRepository = createRepo()
		const clearer = new CacheClearer({ cacheRepository })

		await clearer.run(' devices:* ')

		expect(cacheRepository.delByPattern).toHaveBeenCalledTimes(1)
		expect(cacheRepository.delByPattern).toHaveBeenCalledWith('devices:*', ['denylist:'])
	})

	it('should clear multiple deduplicated patterns when an array is provided', async () => {
		const cacheRepository = createRepo()
		const clearer = new CacheClearer({ cacheRepository })

		await clearer.run(['software:*', 'softwareLicenses:*', ' software:* '])

		expect(cacheRepository.delByPattern).toHaveBeenCalledTimes(2)
		expect(cacheRepository.delByPattern).toHaveBeenCalledWith('software:*', ['denylist:'])
		expect(cacheRepository.delByPattern).toHaveBeenCalledWith('softwareLicenses:*', ['denylist:'])
	})

	it('should throw InvalidArgumentError if any pattern in array targets protected prefix', async () => {
		const cacheRepository = createRepo()
		const clearer = new CacheClearer({ cacheRepository })

		await expect(clearer.run(['devices:*', 'denylist:token1'])).rejects.toThrow(InvalidArgumentError)
		expect(cacheRepository.delByPattern).not.toHaveBeenCalled()
	})
})
