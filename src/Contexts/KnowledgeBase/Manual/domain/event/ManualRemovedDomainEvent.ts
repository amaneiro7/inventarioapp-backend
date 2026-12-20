import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type ManualRemovedAttributes = {
	readonly title: string
	readonly slug: string
}

export class ManualRemovedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'manual.removed'
	readonly title: string
	readonly slug: string

	constructor({
		aggregateId,
		title,
		slug,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		title: string
		slug: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: ManualRemovedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.title = title
		this.slug = slug
	}

	toPrimitives(): ManualRemovedAttributes {
		return { title: this.title, slug: this.slug }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: ManualRemovedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new ManualRemovedDomainEvent({
			aggregateId: params.aggregateId,
			title: params.attributes.title,
			slug: params.attributes.slug,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
