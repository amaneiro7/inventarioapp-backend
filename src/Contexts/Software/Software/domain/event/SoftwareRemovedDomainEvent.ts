import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type SoftwareRemovedAttributes = {
	readonly name: string
}

export class SoftwareRemovedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software.removed'
	readonly name: string

	constructor({
		aggregateId,
		name,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		name: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: SoftwareRemovedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.name = name
	}

	toPrimitives(): SoftwareRemovedAttributes {
		return { name: this.name }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareRemovedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareRemovedDomainEvent({
			aggregateId: params.aggregateId,
			name: params.attributes.name,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
