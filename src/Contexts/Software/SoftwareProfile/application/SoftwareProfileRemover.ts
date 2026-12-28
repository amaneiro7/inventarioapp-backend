import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { SoftwareProfile } from '../domain/entity/SoftwareProfile'
import { SoftwareProfileDoesNotExistError } from '../domain/errors/SoftwareProfileErrors'
import { type SoftwareProfileRepository } from '../domain/repository/SoftwareProfileRepository'
import { SoftwareProfileId } from '../domain/valueObject/SoftwareProfileId'

export class SoftwareProfileRemover {
	private readonly softwareProfileRepository: SoftwareProfileRepository
	private readonly eventBus: EventBus

	constructor({
		softwareProfileRepository,
		eventBus
	}: {
		softwareProfileRepository: SoftwareProfileRepository
		eventBus: EventBus
	}) {
		this.softwareProfileRepository = softwareProfileRepository
		this.eventBus = eventBus
	}

	async run({ id }: { id: string }): Promise<void> {
		const validId = new SoftwareProfileId(id).value
		const stored = await this.softwareProfileRepository.findById(validId)
		if (!stored) {
			throw new SoftwareProfileDoesNotExistError(validId)
		}

		const entity = SoftwareProfile.fromPrimitives(stored)
		entity.delete()
		await this.softwareProfileRepository.remove(validId)
		await this.eventBus.publish(entity.pullDomainEvents())
	}
}
