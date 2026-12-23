import { OperatingSystem } from '../domain/entity/OperatingSystem'
import { type OperatingSystemParams } from '../domain/entity/OperatingSystem.dto'
import { OperatingSystemDoesNotExistError } from '../domain/errors/OperatingSystemDoesNotExist'
import { type OperatingSystemFieldChange } from '../domain/event/OperatingSystemDomainEvents'
import { type OperatingSystemRepository } from '../domain/repository/OperatingSystemRepository'
import { OperatingSystemUniquenessChecker } from '../domain/service/OperatingSystemUniquenessChecker'
import { OperatingSystemId } from '../domain/valueObject/OperatingSystemId'
import { OperatingSystemFamilyExistenceChecker } from '../../OperatingSystemFamily/domain/service/OperatingSystemFamilyExistanceChecker'
import { type OperatingSystemFamilyRepository } from '../../OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { type EventBus } from '../../../../Shared/domain/event/EventBus'

/**
 * @description Use case for updating an existing OperatingSystem version entry.
 */
export class OperatingSystemUpdater {
	private readonly operatingSystemRepository: OperatingSystemRepository
	private readonly familyExistenceChecker: OperatingSystemFamilyExistenceChecker
	private readonly uniquenessChecker: OperatingSystemUniquenessChecker
	private readonly eventBus?: EventBus

	constructor({
		operatingSystemRepository,
		operatingSystemFamilyRepository,
		eventBus
	}: {
		operatingSystemRepository: OperatingSystemRepository
		operatingSystemFamilyRepository: OperatingSystemFamilyRepository
		eventBus?: EventBus
	}) {
		this.operatingSystemRepository = operatingSystemRepository
		this.familyExistenceChecker = new OperatingSystemFamilyExistenceChecker(operatingSystemFamilyRepository)
		this.uniquenessChecker = new OperatingSystemUniquenessChecker(operatingSystemRepository)
		this.eventBus = eventBus
	}

	async run({ id, params }: { id: string; params: Partial<OperatingSystemParams> }): Promise<void> {
		const validId = new OperatingSystemId(id).value
		const stored = await this.operatingSystemRepository.findById(validId)
		if (!stored) {
			throw new OperatingSystemDoesNotExistError(validId)
		}

		const entity = OperatingSystem.fromPrimitives(stored)
		const changes: OperatingSystemFieldChange[] = []
		const uniquenessToCheck: {
			name?: string
			version?: string | null
			buildNumber?: string | null
		} = {}

		if (
			params.operatingSystemFamilyId !== undefined &&
			entity.operatingSystemFamilyValue !== params.operatingSystemFamilyId.trim()
		) {
			const oldFamily = entity.operatingSystemFamilyValue
			entity.updateOperatingSystemFamilyId(params.operatingSystemFamilyId)
			await this.familyExistenceChecker.ensureExist(entity.operatingSystemFamilyValue)
			changes.push({
				field: 'operatingSystemFamilyId',
				oldValue: oldFamily,
				newValue: entity.operatingSystemFamilyValue
			})
		}

		if (params.name !== undefined && entity.nameValue !== params.name.trim()) {
			const oldName = entity.nameValue
			entity.updateName(params.name)
			uniquenessToCheck.name = entity.nameValue
			changes.push({
				field: 'name',
				oldValue: oldName,
				newValue: entity.nameValue
			})
		}

		if (params.version !== undefined && entity.versionValue !== (params.version ? params.version.trim() : null)) {
			const oldVersion = entity.versionValue
			entity.updateVersion(params.version)
			uniquenessToCheck.version = entity.versionValue
			changes.push({
				field: 'version',
				oldValue: oldVersion,
				newValue: entity.versionValue
			})
		}

		if (
			params.buildNumber !== undefined &&
			entity.buildNumberValue !== (params.buildNumber ? params.buildNumber.trim() : null)
		) {
			const oldBuild = entity.buildNumberValue
			entity.updateBuildNumber(params.buildNumber)
			uniquenessToCheck.buildNumber = entity.buildNumberValue
			changes.push({
				field: 'buildNumber',
				oldValue: oldBuild,
				newValue: entity.buildNumberValue
			})
		}

		if (changes.length === 0) {
			return
		}

		await this.uniquenessChecker.ensureUnique(uniquenessToCheck, validId)
		entity.registerUpdateEvent(changes)
		await this.operatingSystemRepository.save(entity.toPrimitives())
		if (this.eventBus) {
			await this.eventBus.publish(entity.pullDomainEvents())
		}
	}
}
