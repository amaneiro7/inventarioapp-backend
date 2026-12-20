import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type ManualChange = {
	field: string
	oldValue: unknown
	newValue: unknown
}

type ManualUpdatedAttributes = {
	readonly changes: ManualChange[]
}

export class ManualUpdatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'manual.updated'
	readonly changes: ManualChange[]

	constructor({
		aggregateId,
		changes,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		changes: ManualChange[]
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: ManualUpdatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.changes = changes
	}

	toPrimitives(): ManualUpdatedAttributes {
		return { changes: this.changes }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: ManualUpdatedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new ManualUpdatedDomainEvent({
			aggregateId: params.aggregateId,
			changes: params.attributes.changes,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
