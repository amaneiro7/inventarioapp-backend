import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { EventBus } from '../../../Shared/domain/event/EventBus'
import type { Logger } from '../../../Shared/domain/Logger'
import { TicketActivityTypeEnum } from '../../domain/TicketEnums'
import type { TicketCatalogRepository } from '../../Catalog/domain/repository/TicketCatalogRepository'
import { Ticket } from '../domain/entity/Ticket'
import type { TicketActorContext, TicketDto } from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import { isActorInUnidadScope, publishEventsBestEffort, requireTicket } from './TicketScopeValidator'

export class TicketClaimer {
	private readonly ticketRepository: TicketRepository
	private readonly ticketCatalogRepository: TicketCatalogRepository
	private readonly eventBus?: EventBus
	private readonly logger?: Logger

	constructor({
		ticketRepository,
		ticketCatalogRepository,
		eventBus,
		logger
	}: {
		ticketRepository: TicketRepository
		ticketCatalogRepository: TicketCatalogRepository
		eventBus?: EventBus
		logger?: Logger
	}) {
		this.ticketRepository = ticketRepository
		this.ticketCatalogRepository = ticketCatalogRepository
		this.eventBus = eventBus
		this.logger = logger
	}

	async run(actor: TicketActorContext, ticketId: string, version?: number): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canClaim) {
			throw new ForbiddenError('No tienes permiso para tomar tickets.')
		}
		const existing = await requireTicket(this.ticketRepository, ticketId)
		const template = await this.ticketCatalogRepository.findTemplateById(existing.templateId)
		const allowFcr = Boolean(template?.allowFirstContactResolution)
		const allowSelfClaim = template?.allowSelfClaim ?? true
		const actorInAssignedUnit = isActorInUnidadScope(actor, existing.assignedUnidadId)

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(version)
		const expectedVersion = existing.version

		entity.claim({
			actorUserId: actor.userId,
			actorInAssignedUnit,
			allowFirstContactResolution: allowFcr,
			allowSelfClaim,
			isAdmin: actor.isAdmin,
			canManageCrossUnit: actor.canManageCrossUnit,
			canAssign: actor.canAssign
		})

		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.CLAIMED,
			description: 'Ticket tomado para atención.',
			metadata: { resolvedByFirstContact: entity.toPrimitives().resolvedByFirstContact }
		})
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)
		return saved
	}
}
