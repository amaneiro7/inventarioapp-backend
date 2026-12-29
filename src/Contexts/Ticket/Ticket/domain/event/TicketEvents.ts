import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type TicketEventAttributes = Record<string, unknown>

export class TicketCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'ticket.created'

	readonly code: string
	readonly templateId: string
	readonly areaId: string
	readonly status: string
	readonly priority: string
	readonly reporterUserId: string
	readonly affectedEmployeeId: string
	readonly assignedUnidadId: string | null

	constructor({
		aggregateId,
		code,
		templateId,
		areaId,
		status,
		priority,
		reporterUserId,
		affectedEmployeeId,
		assignedUnidadId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		code: string
		templateId: string
		areaId: string
		status: string
		priority: string
		reporterUserId: string
		affectedEmployeeId: string
		assignedUnidadId: string | null
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TicketCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.code = code
		this.templateId = templateId
		this.areaId = areaId
		this.status = status
		this.priority = priority
		this.reporterUserId = reporterUserId
		this.affectedEmployeeId = affectedEmployeeId
		this.assignedUnidadId = assignedUnidadId
	}

	toPrimitives(): TicketEventAttributes {
		return {
			code: this.code,
			templateId: this.templateId,
			areaId: this.areaId,
			status: this.status,
			priority: this.priority,
			reporterUserId: this.reporterUserId,
			affectedEmployeeId: this.affectedEmployeeId,
			assignedUnidadId: this.assignedUnidadId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TicketEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new TicketCreatedDomainEvent({
			aggregateId: params.aggregateId,
			code: String(params.attributes.code ?? ''),
			templateId: String(params.attributes.templateId ?? ''),
			areaId: String(params.attributes.areaId ?? ''),
			status: String(params.attributes.status ?? ''),
			priority: String(params.attributes.priority ?? ''),
			reporterUserId: String(params.attributes.reporterUserId ?? ''),
			affectedEmployeeId: String(params.attributes.affectedEmployeeId ?? ''),
			assignedUnidadId: (params.attributes.assignedUnidadId as string | null) ?? null,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class TicketStatusChangedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'ticket.status_changed'

	readonly code: string
	readonly previousStatus: string
	readonly newStatus: string

	constructor({
		aggregateId,
		code,
		previousStatus,
		newStatus,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		code: string
		previousStatus: string
		newStatus: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TicketStatusChangedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.code = code
		this.previousStatus = previousStatus
		this.newStatus = newStatus
	}

	toPrimitives(): TicketEventAttributes {
		return {
			code: this.code,
			previousStatus: this.previousStatus,
			newStatus: this.newStatus
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TicketEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new TicketStatusChangedDomainEvent({
			aggregateId: params.aggregateId,
			code: String(params.attributes.code ?? ''),
			previousStatus: String(params.attributes.previousStatus ?? ''),
			newStatus: String(params.attributes.newStatus ?? ''),
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class TicketAssignedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'ticket.assigned'

	readonly code: string
	readonly assignedToUserId: string | null
	readonly assignedUnidadId: string | null
	readonly resolvedByFirstContact: boolean

	constructor({
		aggregateId,
		code,
		assignedToUserId,
		assignedUnidadId,
		resolvedByFirstContact,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		code: string
		assignedToUserId: string | null
		assignedUnidadId: string | null
		resolvedByFirstContact: boolean
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TicketAssignedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.code = code
		this.assignedToUserId = assignedToUserId
		this.assignedUnidadId = assignedUnidadId
		this.resolvedByFirstContact = resolvedByFirstContact
	}

	toPrimitives(): TicketEventAttributes {
		return {
			code: this.code,
			assignedToUserId: this.assignedToUserId,
			assignedUnidadId: this.assignedUnidadId,
			resolvedByFirstContact: this.resolvedByFirstContact
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TicketEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new TicketAssignedDomainEvent({
			aggregateId: params.aggregateId,
			code: String(params.attributes.code ?? ''),
			assignedToUserId: (params.attributes.assignedToUserId as string | null) ?? null,
			assignedUnidadId: (params.attributes.assignedUnidadId as string | null) ?? null,
			resolvedByFirstContact: Boolean(params.attributes.resolvedByFirstContact),
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class TicketRedirectedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'ticket.redirected'

	readonly code: string
	readonly previousTemplateId: string
	readonly newTemplateId: string
	readonly previousUnidadId: string | null
	readonly newUnidadId: string | null

	constructor({
		aggregateId,
		code,
		previousTemplateId,
		newTemplateId,
		previousUnidadId,
		newUnidadId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		code: string
		previousTemplateId: string
		newTemplateId: string
		previousUnidadId: string | null
		newUnidadId: string | null
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TicketRedirectedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.code = code
		this.previousTemplateId = previousTemplateId
		this.newTemplateId = newTemplateId
		this.previousUnidadId = previousUnidadId
		this.newUnidadId = newUnidadId
	}

	toPrimitives(): TicketEventAttributes {
		return {
			code: this.code,
			previousTemplateId: this.previousTemplateId,
			newTemplateId: this.newTemplateId,
			previousUnidadId: this.previousUnidadId,
			newUnidadId: this.newUnidadId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TicketEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new TicketRedirectedDomainEvent({
			aggregateId: params.aggregateId,
			code: String(params.attributes.code ?? ''),
			previousTemplateId: String(params.attributes.previousTemplateId ?? ''),
			newTemplateId: String(params.attributes.newTemplateId ?? ''),
			previousUnidadId: (params.attributes.previousUnidadId as string | null) ?? null,
			newUnidadId: (params.attributes.newUnidadId as string | null) ?? null,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class TicketResolvedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'ticket.resolved'

	readonly code: string
	readonly slaStatus: string
	readonly resolvedByFirstContact: boolean

	constructor({
		aggregateId,
		code,
		slaStatus,
		resolvedByFirstContact,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		code: string
		slaStatus: string
		resolvedByFirstContact: boolean
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TicketResolvedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.code = code
		this.slaStatus = slaStatus
		this.resolvedByFirstContact = resolvedByFirstContact
	}

	toPrimitives(): TicketEventAttributes {
		return {
			code: this.code,
			slaStatus: this.slaStatus,
			resolvedByFirstContact: this.resolvedByFirstContact
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TicketEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new TicketResolvedDomainEvent({
			aggregateId: params.aggregateId,
			code: String(params.attributes.code ?? ''),
			slaStatus: String(params.attributes.slaStatus ?? ''),
			resolvedByFirstContact: Boolean(params.attributes.resolvedByFirstContact),
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class TicketCsatSubmittedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'ticket.csat_submitted'

	readonly code: string
	readonly rating: number

	constructor({
		aggregateId,
		code,
		rating,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		code: string
		rating: number
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TicketCsatSubmittedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.code = code
		this.rating = rating
	}

	toPrimitives(): TicketEventAttributes {
		return { code: this.code, rating: this.rating }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TicketEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new TicketCsatSubmittedDomainEvent({
			aggregateId: params.aggregateId,
			code: String(params.attributes.code ?? ''),
			rating: Number(params.attributes.rating),
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
