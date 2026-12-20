import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type SoftwareAssignmentEventAttributes = {
	readonly softwareId: string
	readonly deviceId: string | null
	readonly employeeId: string | null
}

export class SoftwareAssignedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software_assignment.assigned'
	readonly softwareId: string
	readonly deviceId: string | null
	readonly employeeId: string | null

	constructor({
		aggregateId,
		softwareId,
		deviceId,
		employeeId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		softwareId: string
		deviceId: string | null
		employeeId: string | null
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: SoftwareAssignedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.softwareId = softwareId
		this.deviceId = deviceId
		this.employeeId = employeeId
	}

	toPrimitives(): SoftwareAssignmentEventAttributes {
		return {
			softwareId: this.softwareId,
			deviceId: this.deviceId,
			employeeId: this.employeeId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareAssignmentEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareAssignedDomainEvent({
			aggregateId: params.aggregateId,
			...params.attributes,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class SoftwareUnassignedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'software_assignment.unassigned'
	readonly softwareId: string
	readonly deviceId: string | null
	readonly employeeId: string | null

	constructor({
		aggregateId,
		softwareId,
		deviceId,
		employeeId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		softwareId: string
		deviceId: string | null
		employeeId: string | null
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: SoftwareUnassignedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.softwareId = softwareId
		this.deviceId = deviceId
		this.employeeId = employeeId
	}

	toPrimitives(): SoftwareAssignmentEventAttributes {
		return {
			softwareId: this.softwareId,
			deviceId: this.deviceId,
			employeeId: this.employeeId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: SoftwareAssignmentEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new SoftwareUnassignedDomainEvent({
			aggregateId: params.aggregateId,
			...params.attributes,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
