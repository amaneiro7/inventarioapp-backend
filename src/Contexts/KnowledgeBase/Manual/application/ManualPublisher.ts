import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { Manual } from '../domain/entity/Manual'
import { ManualStatusEnum } from '../domain/entity/Manual.dto'
import { ManualDoesNotExistError } from '../domain/errors/ManualErrors'
import { type ManualRepository } from '../domain/repository/ManualRepository'
import { ManualId } from '../domain/valueObject/ManualId'

export class ManualPublisher {
	private readonly manualRepository: ManualRepository
	private readonly eventBus: EventBus

	constructor({ manualRepository, eventBus }: { manualRepository: ManualRepository; eventBus: EventBus }) {
		this.manualRepository = manualRepository
		this.eventBus = eventBus
	}

	async run({
		id,
		status = ManualStatusEnum.PUBLISHED,
		updatedByUserId
	}: {
		id: string
		status?: ManualStatusEnum
		updatedByUserId: string
	}): Promise<void> {
		const validId = new ManualId(id).value
		const stored = await this.manualRepository.findById(validId)
		if (!stored) {
			throw new ManualDoesNotExistError(validId)
		}

		const entity = Manual.fromPrimitives(stored)
		if (status === ManualStatusEnum.PUBLISHED) {
			entity.publish(updatedByUserId)
		} else if (status === ManualStatusEnum.ARCHIVED) {
			entity.archive(updatedByUserId)
			entity.registerUpdateEvent([{ field: 'status', oldValue: stored.status, newValue: status }])
		} else {
			entity.setToDraft(updatedByUserId)
			entity.registerUpdateEvent([{ field: 'status', oldValue: stored.status, newValue: status }])
		}

		await this.manualRepository.save(entity.toPrimitives())
		await this.eventBus.publish(entity.pullDomainEvents())
	}
}
