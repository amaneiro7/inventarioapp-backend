import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type KnownErrorChange = {
	field: string
	oldValue: unknown
	newValue: unknown
}

type KnownErrorUpdatedAttributes = {
	readonly changes: KnownErrorChange[]
}

export class KnownErrorUpdatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'known_error.updated'
	readonly changes: KnownErrorChange[]

	constructor({
		aggregateId,
		changes,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		changes: KnownErrorChange[]
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: KnownErrorUpdatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.changes = changes
	}

	toPrimitives(): KnownErrorUpdatedAttributes {
		return { changes: this.changes }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: KnownErrorUpdatedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new KnownErrorUpdatedDomainEvent({
			aggregateId: params.aggregateId,
			changes: params.attributes.changes,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
