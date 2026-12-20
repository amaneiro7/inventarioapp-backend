import { OperatingSystem } from '../domain/entity/OperatingSystem'
import { type OperatingSystemParams } from '../domain/entity/OperatingSystem.dto'
import { OperatingSystemDoesNotExistError } from '../domain/errors/OperatingSystemDoesNotExist'
import { type OperatingSystemRepository } from '../domain/repository/OperatingSystemRepository'
import { OperatingSystemUniquenessChecker } from '../domain/service/OperatingSystemUniquenessChecker'
import { OperatingSystemId } from '../domain/valueObject/OperatingSystemId'
import { OperatingSystemFamilyExistenceChecker } from '../../OperatingSystemFamily/domain/service/OperatingSystemFamilyExistanceChecker'
import { type OperatingSystemFamilyRepository } from '../../OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'

/**
 * @description Use case for updating an existing OperatingSystem version entry.
 */
export class OperatingSystemUpdater {
	private readonly operatingSystemRepository: OperatingSystemRepository
	private readonly familyExistenceChecker: OperatingSystemFamilyExistenceChecker
	private readonly uniquenessChecker: OperatingSystemUniquenessChecker

	constructor({
		operatingSystemRepository,
		operatingSystemFamilyRepository
	}: {
		operatingSystemRepository: OperatingSystemRepository
		operatingSystemFamilyRepository: OperatingSystemFamilyRepository
	}) {
		this.operatingSystemRepository = operatingSystemRepository
		this.familyExistenceChecker = new OperatingSystemFamilyExistenceChecker(operatingSystemFamilyRepository)
		this.uniquenessChecker = new OperatingSystemUniquenessChecker(operatingSystemRepository)
	}

	async run({ id, params }: { id: string; params: Partial<OperatingSystemParams> }): Promise<void> {
		const validId = new OperatingSystemId(id).value
		const stored = await this.operatingSystemRepository.findById(validId)
		if (!stored) {
			throw new OperatingSystemDoesNotExistError(validId)
		}

		const entity = OperatingSystem.fromPrimitives(stored)
		let hasChanges = false
		const uniquenessToCheck: {
			name?: string
			version?: string | null
			buildNumber?: string | null
		} = {}

		if (
			params.operatingSystemFamilyId !== undefined &&
			entity.operatingSystemFamilyValue !== params.operatingSystemFamilyId.trim()
		) {
			entity.updateOperatingSystemFamilyId(params.operatingSystemFamilyId)
			await this.familyExistenceChecker.ensureExist(entity.operatingSystemFamilyValue)
			hasChanges = true
		}

		if (params.name !== undefined && entity.nameValue !== params.name.trim()) {
			entity.updateName(params.name)
			uniquenessToCheck.name = entity.nameValue
			hasChanges = true
		}

		if (params.version !== undefined && entity.versionValue !== (params.version ? params.version.trim() : null)) {
			entity.updateVersion(params.version)
			uniquenessToCheck.version = entity.versionValue
			hasChanges = true
		}

		if (
			params.buildNumber !== undefined &&
			entity.buildNumberValue !== (params.buildNumber ? params.buildNumber.trim() : null)
		) {
			entity.updateBuildNumber(params.buildNumber)
			uniquenessToCheck.buildNumber = entity.buildNumberValue
			hasChanges = true
		}

		if (!hasChanges) {
			return
		}

		await this.uniquenessChecker.ensureUnique(uniquenessToCheck, validId)
		await this.operatingSystemRepository.save(entity.toPrimitives())
	}
}
