import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type KnownErrorCreatedAttributes = {
	readonly code: string
	readonly title: string
	readonly reportedByUserId: string
}

export class KnownErrorCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'known_error.created'
	readonly code: string
	readonly title: string
	readonly reportedByUserId: string

	constructor({
		aggregateId,
		code,
		title,
		reportedByUserId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		code: string
		title: string
		reportedByUserId: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: KnownErrorCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.code = code
		this.title = title
		this.reportedByUserId = reportedByUserId
	}

	toPrimitives(): KnownErrorCreatedAttributes {
		return { code: this.code, title: this.title, reportedByUserId: this.reportedByUserId }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: KnownErrorCreatedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new KnownErrorCreatedDomainEvent({
			aggregateId: params.aggregateId,
			code: params.attributes.code,
			title: params.attributes.title,
			reportedByUserId: params.attributes.reportedByUserId,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
