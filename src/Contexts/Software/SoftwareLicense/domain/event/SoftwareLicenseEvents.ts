import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type SoftwareLicenseBaseAttributes = {
	readonly softwareId: string
}

export type SoftwareLicenseFieldChange = {
	field: string
	oldValue: unknown
	newValue: unknown
}

type SoftwareLicenseUpdatedAttributes = SoftwareLicenseBaseAttributes & {
	readonly changes?: SoftwareLicenseFieldChange[]
}

export class SoftwareLicenseCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software_license.created'
	readonly softwareId: string

	constructor({
		aggregateId,
		softwareId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		softwareId: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: SoftwareLicenseCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.softwareId = softwareId
	}

	toPrimitives(): SoftwareLicenseBaseAttributes {
		return { softwareId: this.softwareId }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareLicenseBaseAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareLicenseCreatedDomainEvent({
			aggregateId: params.aggregateId,
			softwareId: params.attributes.softwareId,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class SoftwareLicenseUpdatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software_license.updated'
	readonly softwareId: string
	readonly changes: SoftwareLicenseFieldChange[]

	constructor({
		aggregateId,
		softwareId,
		changes = [],
		eventId,
		occurredOn
	}: {
		aggregateId: string
		softwareId: string
		changes?: SoftwareLicenseFieldChange[]
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: SoftwareLicenseUpdatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.softwareId = softwareId
		this.changes = changes
	}

	toPrimitives(): SoftwareLicenseUpdatedAttributes {
		return { softwareId: this.softwareId, changes: this.changes }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareLicenseUpdatedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareLicenseUpdatedDomainEvent({
			aggregateId: params.aggregateId,
			softwareId: params.attributes.softwareId,
			changes: params.attributes.changes ?? [],
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class SoftwareLicenseRemovedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software_license.removed'
	readonly softwareId: string

	constructor({
		aggregateId,
		softwareId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		softwareId: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: SoftwareLicenseRemovedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.softwareId = softwareId
	}

	toPrimitives(): SoftwareLicenseBaseAttributes {
		return { softwareId: this.softwareId }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareLicenseBaseAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareLicenseRemovedDomainEvent({
			aggregateId: params.aggregateId,
			softwareId: params.attributes.softwareId,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
