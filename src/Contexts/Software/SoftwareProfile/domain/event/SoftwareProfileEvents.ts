import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type SoftwareProfileEventAttributes = Record<string, unknown>

export interface SoftwareProfileFieldChange {
	field: string
	oldValue: unknown
	newValue: unknown
}

export class SoftwareProfileCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software_profile.created'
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
		super({ eventName: SoftwareProfileCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.name = name
	}

	toPrimitives(): SoftwareProfileEventAttributes {
		return { name: this.name }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareProfileEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareProfileCreatedDomainEvent({
			aggregateId: params.aggregateId,
			name: params.attributes.name as string,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class SoftwareProfileUpdatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software_profile.updated'
	readonly changes: SoftwareProfileFieldChange[]

	constructor({
		aggregateId,
		changes = [],
		eventId,
		occurredOn
	}: {
		aggregateId: string
		changes?: SoftwareProfileFieldChange[]
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: SoftwareProfileUpdatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.changes = changes
	}

	toPrimitives(): SoftwareProfileEventAttributes {
		return { changes: this.changes }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareProfileEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareProfileUpdatedDomainEvent({
			aggregateId: params.aggregateId,
			changes: (params.attributes.changes as SoftwareProfileFieldChange[]) ?? [],
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class SoftwareProfileRemovedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software_profile.removed'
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
		super({ eventName: SoftwareProfileRemovedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.name = name
	}

	toPrimitives(): SoftwareProfileEventAttributes {
		return { name: this.name }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareProfileEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareProfileRemovedDomainEvent({
			aggregateId: params.aggregateId,
			name: params.attributes.name as string,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class SoftwareProfileAppliedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software_profile.applied'
	readonly deviceId: string
	readonly profileIds: string[]
	readonly appliedSoftwareIds: string[]

	constructor({
		aggregateId,
		deviceId,
		profileIds,
		appliedSoftwareIds,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		deviceId: string
		profileIds: string[]
		appliedSoftwareIds: string[]
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: SoftwareProfileAppliedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.deviceId = deviceId
		this.profileIds = profileIds
		this.appliedSoftwareIds = appliedSoftwareIds
	}

	toPrimitives(): SoftwareProfileEventAttributes {
		return {
			deviceId: this.deviceId,
			profileIds: this.profileIds,
			appliedSoftwareIds: this.appliedSoftwareIds
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareProfileEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareProfileAppliedDomainEvent({
			aggregateId: params.aggregateId,
			deviceId: params.attributes.deviceId as string,
			profileIds: (params.attributes.profileIds as string[]) ?? [],
			appliedSoftwareIds: (params.attributes.appliedSoftwareIds as string[]) ?? [],
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
