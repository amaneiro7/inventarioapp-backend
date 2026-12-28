import { OperatingSystemFamilyExistenceChecker } from '../../../Features/OperatingSystem/OperatingSystemFamily/domain/service/OperatingSystemFamilyExistanceChecker'
import { type OperatingSystemFamilyRepository } from '../../../Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { OptimisticConcurrencyError } from '../../../Shared/domain/errors/OptimisticConcurrencyError'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { Software } from '../domain/entity/Software'
import { type SoftwareParams } from '../domain/entity/Software.dto'
import { SoftwareDoesNotExistError } from '../domain/errors/SoftwareErrors'
import { type SoftwareRepository } from '../domain/repository/SoftwareRepository'
import { SoftwareNameUniquenessChecker } from '../domain/service/SoftwareCheckers'
import { SoftwareId } from '../domain/valueObject/SoftwareId'

export class SoftwareUpdater {
	private readonly softwareRepository: SoftwareRepository
	private readonly nameChecker: SoftwareNameUniquenessChecker
	private readonly osFamilyChecker: OperatingSystemFamilyExistenceChecker
	private readonly eventBus: EventBus

	constructor({
		softwareRepository,
		operatingSystemFamilyRepository,
		eventBus
	}: {
		softwareRepository: SoftwareRepository
		operatingSystemFamilyRepository: OperatingSystemFamilyRepository
		eventBus: EventBus
	}) {
		this.softwareRepository = softwareRepository
		this.nameChecker = new SoftwareNameUniquenessChecker(softwareRepository)
		this.osFamilyChecker = new OperatingSystemFamilyExistenceChecker(operatingSystemFamilyRepository)
		this.eventBus = eventBus
	}

	async run({ id, params }: { id: string; params: Partial<SoftwareParams> & { version?: number } }): Promise<void> {
		const validId = new SoftwareId(id).value
		const stored = await this.softwareRepository.findById(validId)
		if (!stored) {
			throw new SoftwareDoesNotExistError(validId)
		}
		if (params.version !== undefined && Number(params.version) !== (stored.version ?? 0)) {
			throw new OptimisticConcurrencyError()
		}

		const entity = Software.fromPrimitives(stored)
		const changes: Array<{ field: string; oldValue: unknown; newValue: unknown }> = []
		const validations: Promise<void>[] = []

		if (params.name !== undefined && entity.nameValue !== params.name.trim()) {
			validations.push(this.nameChecker.ensureUnique(params.name, validId))
			changes.push({ field: 'name', oldValue: entity.nameValue, newValue: params.name })
			entity.updateName(params.name)
		}
		if (params.publisher !== undefined && entity.publisherValue !== params.publisher.trim()) {
			changes.push({ field: 'publisher', oldValue: entity.publisherValue, newValue: params.publisher })
			entity.updatePublisher(params.publisher)
		}
		if (params.softwareType !== undefined && entity.softwareTypeValue !== params.softwareType) {
			changes.push({ field: 'softwareType', oldValue: entity.softwareTypeValue, newValue: params.softwareType })
			entity.updateSoftwareType(params.softwareType)
		}
		if (params.licenseModel !== undefined && entity.licenseModelValue !== params.licenseModel) {
			changes.push({ field: 'licenseModel', oldValue: entity.licenseModelValue, newValue: params.licenseModel })
			entity.updateLicenseModel(params.licenseModel)
		}
		if (params.approvalStatus !== undefined && entity.approvalStatusValue !== params.approvalStatus) {
			changes.push({
				field: 'approvalStatus',
				oldValue: entity.approvalStatusValue,
				newValue: params.approvalStatus
			})
			entity.updateApprovalStatus(params.approvalStatus)
		}
		if (params.officialUrl !== undefined && entity.officialUrlValue !== (params.officialUrl ?? null)) {
			changes.push({ field: 'officialUrl', oldValue: entity.officialUrlValue, newValue: params.officialUrl })
			entity.updateOfficialUrl(params.officialUrl)
		}
		if (params.description !== undefined && entity.descriptionValue !== (params.description ?? null)) {
			changes.push({ field: 'description', oldValue: entity.descriptionValue, newValue: params.description })
			entity.updateDescription(params.description)
		}
		if (params.isActive !== undefined && entity.isActiveValue !== params.isActive) {
			changes.push({ field: 'isActive', oldValue: entity.isActiveValue, newValue: params.isActive })
			entity.updateIsActive(params.isActive)
		}
		if (params.compatibleOsFamilies !== undefined) {
			const nextSet = [...new Set(params.compatibleOsFamilies)].sort()
			const prevSet = [...entity.compatibleOsFamiliesValue].sort()
			if (JSON.stringify(nextSet) !== JSON.stringify(prevSet)) {
				validations.push(this.osFamilyChecker.ensureExist(nextSet))
				changes.push({
					field: 'compatibleOsFamilies',
					oldValue: entity.compatibleOsFamiliesValue,
					newValue: nextSet
				})
				entity.updateCompatibleOsFamilies(nextSet)
			}
		}

		await Promise.all(validations)

		if (changes.length > 0) {
			entity.registerUpdateEvent(changes)
			await this.softwareRepository.save(entity.toPrimitives())
			await this.eventBus.publish(entity.pullDomainEvents())
		}
	}
}
