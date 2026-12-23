import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { OperatingSystem } from '../domain/entity/OperatingSystem'
import { OperatingSystemDoesNotExistError } from '../domain/errors/OperatingSystemDoesNotExist'
import { OperatingSystemId } from '../domain/valueObject/OperatingSystemId'
import { type Primitives } from '../../../../Shared/domain/value-object/Primitives'
import { type OperatingSystemRepository } from '../domain/repository/OperatingSystemRepository'
import { type EventBus } from '../../../../Shared/domain/event/EventBus'

/**
 * @description Use case for removing an existing OperatingSystem version entry.
 */
export class OperatingSystemRemover {
	private readonly operatingSystemRepository: OperatingSystemRepository
	private readonly eventBus?: EventBus

	constructor({
		operatingSystemRepository,
		eventBus
	}: {
		operatingSystemRepository: OperatingSystemRepository
		eventBus?: EventBus
	}) {
		this.operatingSystemRepository = operatingSystemRepository
		this.eventBus = eventBus
	}

	async run({ id }: { id: Primitives<OperatingSystemId> }): Promise<void> {
		const validId = new OperatingSystemId(id).value
		const existing = await this.operatingSystemRepository.findById(validId)
		if (!existing) {
			throw new OperatingSystemDoesNotExistError(validId)
		}

		const hasReferences = await this.operatingSystemRepository.hasActiveReferences(validId)
		if (hasReferences) {
			throw new InvalidArgumentError(
				'No se puede eliminar esta versión del sistema operativo porque está asignada a equipos o reglas de migración.'
			)
		}

		const entity = OperatingSystem.fromPrimitives(existing)
		entity.delete()
		await this.operatingSystemRepository.remove(validId)
		if (this.eventBus) {
			await this.eventBus.publish(entity.pullDomainEvents())
		}
	}
}
