import { DomainEvent } from '../../../../Shared/domain/event/DomainEvent'

type TicketCatalogEventAttributes = Record<string, unknown>

export class TicketAreaCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'ticket_area.created'

	readonly name: string
	readonly code: string

	constructor({
		aggregateId,
		name,
		code,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		name: string
		code: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TicketAreaCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.name = name
		this.code = code
	}

	toPrimitives(): TicketCatalogEventAttributes {
		return { name: this.name, code: this.code }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TicketCatalogEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new TicketAreaCreatedDomainEvent({
			aggregateId: params.aggregateId,
			name: String(params.attributes.name ?? ''),
			code: String(params.attributes.code ?? ''),
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class TicketCategoryCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'ticket_category.created'

	readonly areaId: string
	readonly name: string

	constructor({
		aggregateId,
		areaId,
		name,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		areaId: string
		name: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TicketCategoryCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.areaId = areaId
		this.name = name
	}

	toPrimitives(): TicketCatalogEventAttributes {
		return { areaId: this.areaId, name: this.name }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TicketCatalogEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new TicketCategoryCreatedDomainEvent({
			aggregateId: params.aggregateId,
			areaId: String(params.attributes.areaId ?? ''),
			name: String(params.attributes.name ?? ''),
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class TicketTemplateCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'ticket_template.created'

	readonly categoryId: string
	readonly name: string
	readonly type: string

	constructor({
		aggregateId,
		categoryId,
		name,
		type,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		categoryId: string
		name: string
		type: string
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TicketTemplateCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.categoryId = categoryId
		this.name = name
		this.type = type
	}

	toPrimitives(): TicketCatalogEventAttributes {
		return { categoryId: this.categoryId, name: this.name, type: this.type }
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TicketCatalogEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new TicketTemplateCreatedDomainEvent({
			aggregateId: params.aggregateId,
			categoryId: String(params.attributes.categoryId ?? ''),
			name: String(params.attributes.name ?? ''),
			type: String(params.attributes.type ?? ''),
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}

export class TicketRoutingRuleCreatedDomainEvent extends DomainEvent {
	static readonly EVENT_NAME = 'ticket_routing_rule.created'

	readonly targetUnidadId: string
	readonly areaId: string | null
	readonly templateId: string | null

	constructor({
		aggregateId,
		targetUnidadId,
		areaId,
		templateId,
		eventId,
		occurredOn
	}: {
		aggregateId: string
		targetUnidadId: string
		areaId: string | null
		templateId: string | null
		eventId?: string
		occurredOn?: Date
	}) {
		super({ eventName: TicketRoutingRuleCreatedDomainEvent.EVENT_NAME, aggregateId, eventId, occurredOn })
		this.targetUnidadId = targetUnidadId
		this.areaId = areaId
		this.templateId = templateId
	}

	toPrimitives(): TicketCatalogEventAttributes {
		return {
			targetUnidadId: this.targetUnidadId,
			areaId: this.areaId,
			templateId: this.templateId
		}
	}

	static fromPrimitives(params: {
		aggregateId: string
		attributes: TicketCatalogEventAttributes
		eventId: string
		occurredOn: Date
	}): DomainEvent {
		return new TicketRoutingRuleCreatedDomainEvent({
			aggregateId: params.aggregateId,
			targetUnidadId: String(params.attributes.targetUnidadId ?? ''),
			areaId: (params.attributes.areaId as string | null) ?? null,
			templateId: (params.attributes.templateId as string | null) ?? null,
			eventId: params.eventId,
			occurredOn: params.occurredOn
		})
	}
}
