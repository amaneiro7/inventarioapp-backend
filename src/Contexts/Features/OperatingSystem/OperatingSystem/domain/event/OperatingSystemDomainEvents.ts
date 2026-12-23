import { DomainEvent } from '../../../../../Shared/domain/event/DomainEvent'

type OperatingSystemBaseAttributes = {
	readonly name: string
	readonly version: string | null
	readonly buildNumber: string | null
	readonly operatingSystemFamilyId: string
}

export type OperatingSystemFieldChange = {
	field: string
	oldValue: unknown
	newValue: unknown
}

type OperatingSystemUpdatedAttributes = {
	readonly changes: OperatingSystemFieldChange[]
}

export class OperatingSystemCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'operating_system.created'
	readonly name: string
	readonly version: string | null
	readonly buildNumber: string | null
	readonly operatingSystemFamilyId: string

	constructor({
		aggregateId,
		name,
		version,
		buildNumber,
		operatingSystemFamilyId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		name: string
		version: string | null
		buildNumber: string | null
		operatingSystemFamilyId: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: OperatingSystemCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.name = name
		this.version = version
		this.buildNumber = buildNumber
		this.operatingSystemFamilyId = operatingSystemFamilyId
	}

	toPrimitives(): OperatingSystemBaseAttributes {
		return {
			name: this.name,
			version: this.version,
			buildNumber: this.buildNumber,
			operatingSystemFamilyId: this.operatingSystemFamilyId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: OperatingSystemBaseAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new OperatingSystemCreatedDomainEvent({
			aggregateId: params.aggregateId,
			...params.attributes,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class OperatingSystemUpdatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'operating_system.updated'
	readonly changes: OperatingSystemFieldChange[]

	constructor({
		aggregateId,
		changes,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		changes: OperatingSystemFieldChange[]
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: OperatingSystemUpdatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.changes = changes
	}

	toPrimitives(): OperatingSystemUpdatedAttributes {
		return { changes: this.changes }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: OperatingSystemUpdatedAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new OperatingSystemUpdatedDomainEvent({
			aggregateId: params.aggregateId,
			changes: params.attributes.changes,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class OperatingSystemRemovedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'operating_system.removed'
	readonly name: string
	readonly version: string | null
	readonly buildNumber: string | null
	readonly operatingSystemFamilyId: string

	constructor({
		aggregateId,
		name,
		version,
		buildNumber,
		operatingSystemFamilyId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		name: string
		version: string | null
		buildNumber: string | null
		operatingSystemFamilyId: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: OperatingSystemRemovedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.name = name
		this.version = version
		this.buildNumber = buildNumber
		this.operatingSystemFamilyId = operatingSystemFamilyId
	}

	toPrimitives(): OperatingSystemBaseAttributes {
		return {
			name: this.name,
			version: this.version,
			buildNumber: this.buildNumber,
			operatingSystemFamilyId: this.operatingSystemFamilyId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: OperatingSystemBaseAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new OperatingSystemRemovedDomainEvent({
			aggregateId: params.aggregateId,
			...params.attributes,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
