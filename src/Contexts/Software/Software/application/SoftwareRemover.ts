import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { Software } from '../domain/entity/Software'
import { SoftwareDoesNotExistError } from '../domain/errors/SoftwareErrors'
import { type SoftwareRepository } from '../domain/repository/SoftwareRepository'
import { SoftwareId } from '../domain/valueObject/SoftwareId'

export class SoftwareRemover {
	private readonly softwareRepository: SoftwareRepository
	private readonly eventBus: EventBus

	constructor({ softwareRepository, eventBus }: { softwareRepository: SoftwareRepository; eventBus: EventBus }) {
		this.softwareRepository = softwareRepository
		this.eventBus = eventBus
	}

	async run({ id }: { id: string }): Promise<void> {
		const validId = new SoftwareId(id).value
		const stored = await this.softwareRepository.findById(validId)
		if (!stored) {
			throw new SoftwareDoesNotExistError(validId)
		}

		const hasReferences = await this.softwareRepository.hasActiveReferences(validId)
		if (hasReferences) {
			throw new InvalidArgumentError(
				'No se puede eliminar el software porque tiene licencias o asignaciones registradas.'
			)
		}

		const entity = Software.fromPrimitives(stored)
		entity.delete()

		await this.softwareRepository.remove(validId)
		await this.eventBus.publish(entity.pullDomainEvents())
	}
}
