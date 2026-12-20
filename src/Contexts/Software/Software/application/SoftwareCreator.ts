import { OperatingSystemFamilyExistenceChecker } from '../../../Features/OperatingSystem/OperatingSystemFamily/domain/service/OperatingSystemFamilyExistanceChecker'
import { type OperatingSystemFamilyRepository } from '../../../Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { Software } from '../domain/entity/Software'
import { type SoftwareParams } from '../domain/entity/Software.dto'
import { type SoftwareRepository } from '../domain/repository/SoftwareRepository'
import { SoftwareNameUniquenessChecker } from '../domain/service/SoftwareCheckers'

export class SoftwareCreator {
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

	async run(params: SoftwareParams): Promise<void> {
		const entity = Software.create(params)

		await Promise.all([
			this.nameChecker.ensureUnique(entity.nameValue),
			this.osFamilyChecker.ensureExist(entity.compatibleOsFamiliesValue)
		])

		await this.softwareRepository.save(entity.toPrimitives())
		await this.eventBus.publish(entity.pullDomainEvents())
	}
}
