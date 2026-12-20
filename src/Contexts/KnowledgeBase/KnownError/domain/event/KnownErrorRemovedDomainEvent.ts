import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type KnownErrorRemovedAttributes = {
	readonly code: string
	readonly title: string
}

export class KnownErrorRemovedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'known_error.removed'
	readonly code: string
	readonly title: string

	constructor({
		aggregateId,
		code,
		title,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		code: string
		title: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: KnownErrorRemovedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.code = code
		this.title = title
	}

	toPrimitives(): KnownErrorRemovedAttributes {
		return { code: this.code, title: this.title }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: KnownErrorRemovedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new KnownErrorRemovedDomainEvent({
			aggregateId: params.aggregateId,
			code: params.attributes.code,
			title: params.attributes.title,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
