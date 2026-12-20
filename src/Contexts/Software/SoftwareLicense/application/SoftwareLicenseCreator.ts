import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { SoftwareExistenceChecker } from '../../Software/domain/service/SoftwareCheckers'
import { type SoftwareRepository } from '../../Software/domain/repository/SoftwareRepository'
import { SoftwareLicense } from '../domain/entity/SoftwareLicense'
import { type SoftwareLicenseParams } from '../domain/entity/SoftwareLicense.dto'
import { type SoftwareLicenseRepository } from '../domain/repository/SoftwareLicenseRepository'

export class SoftwareLicenseCreator {
	private readonly softwareLicenseRepository: SoftwareLicenseRepository
	private readonly softwareChecker: SoftwareExistenceChecker
	private readonly eventBus: EventBus

	constructor({
		softwareLicenseRepository,
		softwareRepository,
		eventBus
	}: {
		softwareLicenseRepository: SoftwareLicenseRepository
		softwareRepository: SoftwareRepository
		eventBus: EventBus
	}) {
		this.softwareLicenseRepository = softwareLicenseRepository
		this.softwareChecker = new SoftwareExistenceChecker(softwareRepository)
		this.eventBus = eventBus
	}

	async run(params: SoftwareLicenseParams): Promise<void> {
		const entity = SoftwareLicense.create(params)
		await this.softwareChecker.ensureExist(entity.softwareIdValue)

		await this.softwareLicenseRepository.save(entity.toPrimitives())
		await this.eventBus.publish(entity.pullDomainEvents())
	}
}
