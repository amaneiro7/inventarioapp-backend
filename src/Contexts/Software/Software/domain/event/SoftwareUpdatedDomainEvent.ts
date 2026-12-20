import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type SoftwareChange = {
	field: string
	oldValue: unknown
	newValue: unknown
}

type SoftwareUpdatedAttributes = {
	readonly changes: SoftwareChange[]
}

export class SoftwareUpdatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software.updated'
	readonly changes: SoftwareChange[]

	constructor({
		aggregateId,
		changes,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		changes: SoftwareChange[]
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: SoftwareUpdatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.changes = changes
	}

	toPrimitives(): SoftwareUpdatedAttributes {
		return { changes: this.changes }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareUpdatedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareUpdatedDomainEvent({
			aggregateId: params.aggregateId,
			changes: params.attributes.changes,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
