import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { KnownError } from '../domain/entity/KnownError'
import { KnownErrorDoesNotExistError } from '../domain/errors/KnownErrorErrors'
import { type KnownErrorRepository } from '../domain/repository/KnownErrorRepository'
import { KnownErrorId } from '../domain/valueObject/KnownErrorId'

export class KnownErrorRemover {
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

	async run({ id, user }: { id: string; user?: JwtPayloadUser }): Promise<void> {
		const validId = new KnownErrorId(id).value
		const stored = await this.knownErrorRepository.findById(validId)
		if (!stored) {
			throw new KnownErrorDoesNotExistError(validId)
		}

		const entity = KnownError.fromPrimitives(stored)
		entity.delete()

		await this.knownErrorRepository.remove(validId)
		const events = entity.pullDomainEvents()
		if (user?.sub) {
			events.forEach(event => Object.assign(event, { userId: user.sub }))
		}
		await this.eventBus.publish(events)
	}
}
