import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type ManualPublishedAttributes = {
	readonly slug: string
	readonly documentVersion: string
	readonly updatedByUserId: string
}

export class ManualPublishedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'manual.published'
	readonly slug: string
	readonly documentVersion: string
	readonly updatedByUserId: string

	constructor({
		aggregateId,
		slug,
		documentVersion,
		updatedByUserId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		slug: string
		documentVersion: string
		updatedByUserId: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: ManualPublishedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.slug = slug
		this.documentVersion = documentVersion
		this.updatedByUserId = updatedByUserId
	}

	toPrimitives(): ManualPublishedAttributes {
		return {
			slug: this.slug,
			documentVersion: this.documentVersion,
			updatedByUserId: this.updatedByUserId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: ManualPublishedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new ManualPublishedDomainEvent({
			aggregateId: params.aggregateId,
			slug: params.attributes.slug,
			documentVersion: params.attributes.documentVersion,
			updatedByUserId: params.attributes.updatedByUserId,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
