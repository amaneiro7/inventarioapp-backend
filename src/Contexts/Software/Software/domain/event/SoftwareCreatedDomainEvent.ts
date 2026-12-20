import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type SoftwareCreatedAttributes = {
	readonly name: string
}

export class SoftwareCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software.created'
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
		super({ eventName: SoftwareCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.name = name
	}

	toPrimitives(): SoftwareCreatedAttributes {
		return { name: this.name }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareCreatedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareCreatedDomainEvent({
			aggregateId: params.aggregateId,
			name: params.attributes.name,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
