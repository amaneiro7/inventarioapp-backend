import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type ManualCreatedAttributes = {
	readonly title: string
	readonly slug: string
	readonly authorUserId: string
}

export class ManualCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'manual.created'
	readonly title: string
	readonly slug: string
	readonly authorUserId: string

	constructor({
		aggregateId,
		title,
		slug,
		authorUserId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		title: string
		slug: string
		authorUserId: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: ManualCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.title = title
		this.slug = slug
		this.authorUserId = authorUserId
	}

	toPrimitives(): ManualCreatedAttributes {
		return { title: this.title, slug: this.slug, authorUserId: this.authorUserId }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: ManualCreatedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new ManualCreatedDomainEvent({
			aggregateId: params.aggregateId,
			title: params.attributes.title,
			slug: params.attributes.slug,
			authorUserId: params.attributes.authorUserId,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
