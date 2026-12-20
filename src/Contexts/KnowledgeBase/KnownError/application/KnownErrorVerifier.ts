import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { KnownError } from '../domain/entity/KnownError'
import { type KnownErrorStatusEnum } from '../domain/entity/KnownError.dto'
import { KnownErrorDoesNotExistError } from '../domain/errors/KnownErrorErrors'
import { type KnownErrorRepository } from '../domain/repository/KnownErrorRepository'
import { KnownErrorId } from '../domain/valueObject/KnownErrorId'

export class KnownErrorVerifier {
	private readonly knownErrorRepository: KnownErrorRepository
	private readonly eventBus: EventBus

	constructor({
		knownErrorRepository,
		eventBus
	}: {
		knownErrorRepository: KnownErrorRepository
		eventBus: EventBus
	}) {
		this.knownErrorRepository = knownErrorRepository
		this.eventBus = eventBus
	}

	async run({
		id,
		verifiedByUserId,
		status
	}: {
		id: string
		verifiedByUserId: string
		status?: KnownErrorStatusEnum
	}): Promise<void> {
		const validId = new KnownErrorId(id).value
		const stored = await this.knownErrorRepository.findById(validId)
		if (!stored) {
			throw new KnownErrorDoesNotExistError(validId)
		}

		const entity = KnownError.fromPrimitives(stored)
		entity.verify(verifiedByUserId, status)

		await this.knownErrorRepository.save(entity.toPrimitives())
		await this.eventBus.publish(entity.pullDomainEvents())
	}
}
