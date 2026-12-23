import { OperatingSystem } from '../domain/entity/OperatingSystem'
import { type OperatingSystemParams } from '../domain/entity/OperatingSystem.dto'
import { type OperatingSystemRepository } from '../domain/repository/OperatingSystemRepository'
import { OperatingSystemUniquenessChecker } from '../domain/service/OperatingSystemUniquenessChecker'
import { OperatingSystemName } from '../domain/valueObject/OperatingSystemName'
import { OperatingSystemBuildNumber } from '../domain/valueObject/OperatingSystemBuildNumber'
import { OperatingSystemVersion } from '../domain/valueObject/OperatingSystemVersion'
import { OperatingSystemFamilyId } from '../../OperatingSystemFamily/domain/valueObject/OperatingSystemFamilyId'
import { OperatingSystemFamilyExistenceChecker } from '../../OperatingSystemFamily/domain/service/OperatingSystemFamilyExistanceChecker'
import { type OperatingSystemFamilyRepository } from '../../OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { type EventBus } from '../../../../Shared/domain/event/EventBus'

/**
 * @description Use case for creating a new OperatingSystem version entry.
 */
export class OperatingSystemCreator {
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

	async run(params: OperatingSystemParams): Promise<void> {
		const validName = new OperatingSystemName(params.name).value
		const validBuildNumber = new OperatingSystemBuildNumber(params.buildNumber ?? null).value
		const validVersion = new OperatingSystemVersion(params.version ?? null).value
		const validFamilyId = new OperatingSystemFamilyId(params.operatingSystemFamilyId).value

		await this.familyExistenceChecker.ensureExist(validFamilyId)
		await this.uniquenessChecker.ensureUnique({
			name: validName,
			version: validVersion,
			buildNumber: validBuildNumber
		})

		const nextId = await this.operatingSystemRepository.getNextId()
		const entity = OperatingSystem.create({
			id: nextId,
			name: validName,
			buildNumber: validBuildNumber,
			version: validVersion,
			operatingSystemFamilyId: validFamilyId
		})

		await this.operatingSystemRepository.save(entity.toPrimitives())
		if (this.eventBus) {
			await this.eventBus.publish(entity.pullDomainEvents())
		}
	}
}
