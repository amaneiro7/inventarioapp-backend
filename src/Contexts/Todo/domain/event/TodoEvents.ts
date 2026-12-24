import { DomainEvent } from '../../../Shared/domain/event/DomainEvent'

type TodoEventAttributes = Record<string, unknown>

export interface TodoFieldChange {
	field: string
	oldValue: unknown
	newValue: unknown
}

export class TodoCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'todo.created'

	readonly visibility: string
	readonly status: string
	readonly priority: string
	readonly unidadId: string | null
	readonly createdBy: string
	readonly assignedTo: string | null
	readonly deviceId: string | null
	readonly batchId: string | null
	readonly isPrivate: boolean
	readonly title?: string

	constructor({
		aggregateId,
		visibility,
		status,
		priority,
		unidadId,
		createdBy,
		assignedTo,
		deviceId,
		batchId,
		isPrivate,
		title,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		visibility: string
		status: string
		priority: string
		unidadId: string | null
		createdBy: string
		assignedTo: string | null
		deviceId: string | null
		batchId: string | null
		isPrivate: boolean
		title?: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TodoCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.visibility = visibility
		this.status = status
		this.priority = priority
		this.unidadId = unidadId
		this.createdBy = createdBy
		this.assignedTo = assignedTo
		this.deviceId = deviceId
		this.batchId = batchId
		this.isPrivate = isPrivate
		// Privadas nunca exponen texto plano en eventos ni historial
		this.title = isPrivate ? undefined : title
	}

	toPrimitives(): TodoEventAttributes {
		return {
			visibility: this.visibility,
			status: this.status,
			priority: this.priority,
			unidadId: this.unidadId,
			createdBy: this.createdBy,
			assignedTo: this.assignedTo,
			deviceId: this.deviceId,
			batchId: this.batchId,
			isPrivate: this.isPrivate,
			...(this.title !== undefined ? { title: this.title } : {})
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TodoEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		const { aggregateId, attributes, eventId, occurredOn } = params
		return new TodoCreatedDomainEvent({
			aggregateId,
			visibility: attributes.visibility as string,
			status: attributes.status as string,
			priority: attributes.priority as string,
			unidadId: (attributes.unidadId as string | null) ?? null,
			createdBy: attributes.createdBy as string,
			assignedTo: (attributes.assignedTo as string | null) ?? null,
			deviceId: (attributes.deviceId as string | null) ?? null,
			batchId: (attributes.batchId as string | null) ?? null,
			isPrivate: Boolean(attributes.isPrivate),
			title: attributes.title as string | undefined,
			eventId,
			occurredOn
		})
	}
}

export class TodoUpdatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'todo.updated'

	readonly updatedById: string
	readonly isPrivate: boolean
	readonly changes: TodoFieldChange[]

	constructor({
		aggregateId,
		updatedById,
		isPrivate,
		changes,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		updatedById: string
		isPrivate: boolean
		changes: TodoFieldChange[]
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TodoUpdatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.updatedById = updatedById
		this.isPrivate = isPrivate
		this.changes = isPrivate ? [] : changes
	}

	toPrimitives(): TodoEventAttributes {
		return {
			updatedById: this.updatedById,
			isPrivate: this.isPrivate,
			changes: this.changes
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TodoEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		const { aggregateId, attributes, eventId, occurredOn } = params
		return new TodoUpdatedDomainEvent({
			aggregateId,
			updatedById: attributes.updatedById as string,
			isPrivate: Boolean(attributes.isPrivate),
			changes: (attributes.changes as TodoFieldChange[]) ?? [],
			eventId,
			occurredOn
		})
	}
}

export class TodoClaimedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'todo.claimed'

	readonly claimedBy: string
	readonly unidadId: string | null
	readonly status: string

	constructor({
		aggregateId,
		claimedBy,
		unidadId,
		status,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		claimedBy: string
		unidadId: string | null
		status: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TodoClaimedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.claimedBy = claimedBy
		this.unidadId = unidadId
		this.status = status
	}

	toPrimitives(): TodoEventAttributes {
		return {
			claimedBy: this.claimedBy,
			unidadId: this.unidadId,
			status: this.status
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TodoEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		const { aggregateId, attributes, eventId, occurredOn } = params
		return new TodoClaimedDomainEvent({
			aggregateId,
			claimedBy: attributes.claimedBy as string,
			unidadId: (attributes.unidadId as string | null) ?? null,
			status: attributes.status as string,
			eventId,
			occurredOn
		})
	}
}

export class TodoDeletedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'todo.deleted'

	readonly createdBy: string
	readonly isPrivate: boolean

	constructor({
		aggregateId,
		createdBy,
		isPrivate,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		createdBy: string
		isPrivate: boolean
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TodoDeletedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.createdBy = createdBy
		this.isPrivate = isPrivate
	}

	toPrimitives(): TodoEventAttributes {
		return {
			createdBy: this.createdBy,
			isPrivate: this.isPrivate
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TodoEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		const { aggregateId, attributes, eventId, occurredOn } = params
		return new TodoDeletedDomainEvent({
			aggregateId,
			createdBy: attributes.createdBy as string,
			isPrivate: Boolean(attributes.isPrivate),
			eventId,
			occurredOn
		})
	}
}
