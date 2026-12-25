import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

/**
 * @description Defines the attributes for the SiteCreatedDomainEvent.
 * This type is used for serializing and deserializing the event data.
 */
type SiteCreatedDomainEventAttributes = {
	readonly cityId: string
	readonly name: string
	readonly address: string
	readonly latitude?: number | null
	readonly longitude?: number | null
}

/**
 * @description Represents the domain event that is triggered when a new Site is created.
 */
export class SiteCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'site.created'

	readonly cityId: string
	readonly name: string
	readonly address: string
	readonly latitude: number | null
	readonly longitude: number | null

	constructor({
		aggregateId,
		name,
		cityId,
		address,
		latitude = null,
		longitude = null,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		name: string
		cityId: string
		address: string
		latitude?: number | null
		longitude?: number | null
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: SiteCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.name = name
		this.cityId = cityId
		this.address = address
		this.latitude = latitude
		this.longitude = longitude
	}

	toPrimitives(): SiteCreatedDomainEventAttributes {
		return {
			name: this.name,
			cityId: this.cityId,
			address: this.address,
			latitude: this.latitude,
			longitude: this.longitude
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SiteCreatedDomainEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		const { aggregateId, attributes, eventId, occurredOn } = params
		return new SiteCreatedDomainEvent({
			aggregateId,
			...attributes,
			eventId,
			occurredOn
		})
	}
}
