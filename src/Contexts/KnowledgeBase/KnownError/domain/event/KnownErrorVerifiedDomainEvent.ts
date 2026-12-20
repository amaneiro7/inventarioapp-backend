import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type KnownErrorVerifiedAttributes = {
	readonly code: string
	readonly status: string
	readonly verifiedByUserId: string
}

export class KnownErrorVerifiedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'known_error.verified'
	readonly code: string
	readonly status: string
	readonly verifiedByUserId: string

	constructor({
		aggregateId,
		code,
		status,
		verifiedByUserId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		code: string
		status: string
		verifiedByUserId: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: KnownErrorVerifiedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.code = code
		this.status = status
		this.verifiedByUserId = verifiedByUserId
	}

	toPrimitives(): KnownErrorVerifiedAttributes {
		return {
			code: this.code,
			status: this.status,
			verifiedByUserId: this.verifiedByUserId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: KnownErrorVerifiedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new KnownErrorVerifiedDomainEvent({
			aggregateId: params.aggregateId,
			code: params.attributes.code,
			status: params.attributes.status,
			verifiedByUserId: params.attributes.verifiedByUserId,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
