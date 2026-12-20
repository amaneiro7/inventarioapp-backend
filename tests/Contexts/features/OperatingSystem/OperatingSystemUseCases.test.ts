import { randomUUID } from 'node:crypto'
import { OperatingSystemCreator } from '../../../../src/Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemCreator'
import { OperatingSystemFinder } from '../../../../src/Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemFinder'
import { OperatingSystemRemover } from '../../../../src/Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemRemover'
import { OperatingSystemUpdater } from '../../../../src/Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemUpdater'
import { OperatingSystemDoesNotExistError } from '../../../../src/Contexts/Features/OperatingSystem/OperatingSystem/domain/errors/OperatingSystemDoesNotExist'
import { OperatingSystemFamilyDoesNotExistError } from '../../../../src/Contexts/Features/OperatingSystem/OperatingSystemFamily/domain/errors/OperatingSystemFamilyDoesNotExist'
import { InvalidArgumentError } from '../../../../src/Contexts/Shared/domain/errors/ApiError'
import { type OperatingSystemRepository } from '../../../../src/Contexts/Features/OperatingSystem/OperatingSystem/domain/repository/OperatingSystemRepository'
import { type OperatingSystemFamilyRepository } from '../../../../src/Contexts/Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'

describe('OperatingSystemCreator & OperatingSystemRemover', () => {
	const validParams = {
		name: 'Windows 11 24H2',
		operatingSystemFamilyId: 'windows-11',
		version: '24H2',
		buildNumber: '26100'
	}

	const buildRepos = () => {
		const operatingSystemRepository = {
			searchAll: jest.fn(),
			findById: jest.fn(),
			findByIds: jest.fn(),
			findByName: jest.fn().mockResolvedValue(null),
			findByVersion: jest.fn().mockResolvedValue(null),
			findByBuildNumber: jest.fn().mockResolvedValue(null),
			getNextId: jest.fn().mockResolvedValue('37'),
			hasActiveReferences: jest.fn().mockResolvedValue(false),
			save: jest.fn().mockResolvedValue(undefined),
			remove: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<OperatingSystemRepository>

		const operatingSystemFamilyRepository = {
			searchAll: jest.fn(),
			findById: jest.fn(),
			findByIds: jest.fn().mockResolvedValue([{ id: 'windows-11', name: 'Windows 11' }])
		} as unknown as jest.Mocked<OperatingSystemFamilyRepository>

		return { operatingSystemRepository, operatingSystemFamilyRepository }
	}

	it('should create and save a new OperatingSystem version when family exists and fields are unique', async () => {
		const { operatingSystemRepository, operatingSystemFamilyRepository } = buildRepos()
		const creator = new OperatingSystemCreator({
			operatingSystemRepository,
			operatingSystemFamilyRepository
		})

		await creator.run(validParams)

		expect(operatingSystemRepository.getNextId).toHaveBeenCalledTimes(1)
		expect(operatingSystemRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({
				id: '37',
				name: 'Windows 11 24H2',
				operatingSystemFamilyId: 'windows-11',
				version: '24H2',
				buildNumber: '26100'
			})
		)
	})

	it('should throw OperatingSystemFamilyDoesNotExistError if family does not exist', async () => {
		const { operatingSystemRepository, operatingSystemFamilyRepository } = buildRepos()
		operatingSystemFamilyRepository.findByIds.mockResolvedValue([])
		const creator = new OperatingSystemCreator({
			operatingSystemRepository,
			operatingSystemFamilyRepository
		})

		await expect(creator.run(validParams)).rejects.toThrow(OperatingSystemFamilyDoesNotExistError)
		expect(operatingSystemRepository.getNextId).not.toHaveBeenCalled()
		expect(operatingSystemRepository.save).not.toHaveBeenCalled()
	})

	it('should reject duplicate name, version, or buildNumber', async () => {
		const { operatingSystemRepository, operatingSystemFamilyRepository } = buildRepos()
		const creator = new OperatingSystemCreator({
			operatingSystemRepository,
			operatingSystemFamilyRepository
		})

		operatingSystemRepository.findByName.mockResolvedValueOnce({ id: '1', ...validParams } as never)
		await expect(creator.run(validParams)).rejects.toThrow(InvalidArgumentError)

		operatingSystemRepository.findByVersion.mockResolvedValueOnce({ id: '1', ...validParams } as never)
		await expect(creator.run(validParams)).rejects.toThrow(InvalidArgumentError)

		operatingSystemRepository.findByBuildNumber.mockResolvedValueOnce({ id: '1', ...validParams } as never)
		await expect(creator.run(validParams)).rejects.toThrow(InvalidArgumentError)
	})

	it('should delete an unreferenced OperatingSystem version and block referenced or missing ones', async () => {
		const { operatingSystemRepository } = buildRepos()
		const remover = new OperatingSystemRemover({ operatingSystemRepository })
		const osId = randomUUID()

		operatingSystemRepository.findById.mockResolvedValueOnce(null)
		await expect(remover.run({ id: osId })).rejects.toThrow(OperatingSystemDoesNotExistError)

		operatingSystemRepository.findById.mockResolvedValueOnce({ id: osId, ...validParams } as never)
		operatingSystemRepository.hasActiveReferences.mockResolvedValueOnce(true)
		await expect(remover.run({ id: osId })).rejects.toThrow(InvalidArgumentError)
		expect(operatingSystemRepository.remove).not.toHaveBeenCalled()

		operatingSystemRepository.findById.mockResolvedValueOnce({ id: osId, ...validParams } as never)
		operatingSystemRepository.hasActiveReferences.mockResolvedValueOnce(false)
		await remover.run({ id: osId })
		expect(operatingSystemRepository.remove).toHaveBeenCalledWith(osId)
	})

	it('should find an OperatingSystem version by id and throw if missing', async () => {
		const { operatingSystemRepository } = buildRepos()
		const finder = new OperatingSystemFinder({ operatingSystemRepository })
		const osId = randomUUID()

		operatingSystemRepository.findById.mockResolvedValueOnce(null)
		await expect(finder.run({ id: osId })).rejects.toThrow(OperatingSystemDoesNotExistError)

		operatingSystemRepository.findById.mockResolvedValueOnce({ id: osId, ...validParams } as never)
		const found = await finder.run({ id: osId })
		expect(found.id).toBe(osId)
	})

	it('should update OperatingSystem fields, validate family & uniqueness, and ignore same-record matches', async () => {
		const { operatingSystemRepository, operatingSystemFamilyRepository } = buildRepos()
		const updater = new OperatingSystemUpdater({
			operatingSystemRepository,
			operatingSystemFamilyRepository
		})
		const osId = randomUUID()
		const stored = { id: osId, ...validParams }

		operatingSystemRepository.findById.mockResolvedValueOnce(null)
		await expect(updater.run({ id: osId, params: { name: 'Windows 11 25H2' } })).rejects.toThrow(
			OperatingSystemDoesNotExistError
		)

		operatingSystemRepository.findById.mockResolvedValueOnce(stored as never)
		operatingSystemRepository.findByName.mockResolvedValueOnce({ id: randomUUID(), name: 'Duplicado' } as never)
		await expect(updater.run({ id: osId, params: { name: 'Duplicado' } })).rejects.toThrow(InvalidArgumentError)
		expect(operatingSystemRepository.save).not.toHaveBeenCalled()

		operatingSystemRepository.findById.mockResolvedValueOnce(stored as never)
		operatingSystemFamilyRepository.findByIds.mockResolvedValueOnce([
			{ id: 'windows-server', name: 'Windows Server' }
		])
		await updater.run({
			id: osId,
			params: {
				name: 'Windows 11 24H2 Pro',
				version: '24H2-PRO',
				buildNumber: null,
				operatingSystemFamilyId: 'windows-server'
			}
		})

		expect(operatingSystemRepository.save).toHaveBeenCalledWith({
			id: osId,
			name: 'Windows 11 24H2 Pro',
			version: '24H2-PRO',
			buildNumber: null,
			operatingSystemFamilyId: 'windows-server'
		})
	})
})
