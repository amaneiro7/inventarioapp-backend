import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { EventBus } from '../../../Shared/domain/event/EventBus'
import type { Logger } from '../../../Shared/domain/Logger'
import { TicketActivityTypeEnum, TicketApprovalStatusEnum } from '../../domain/TicketEnums'
import type { TicketCatalogRepository } from '../../Catalog/domain/repository/TicketCatalogRepository'
import { Ticket } from '../domain/entity/Ticket'
import type { TicketActorContext, TicketDto } from '../domain/entity/Ticket.dto'
import { TicketDoesNotExistError, TicketInvalidStateTransitionError } from '../domain/errors/TicketErrors'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import { isActorInUnidadScope, publishEventsBestEffort } from './TicketScopeValidator'

export class TicketApprover {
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

	async approve(
		actor: TicketActorContext,
		ticketId: string,
		input?: { comment?: string; version?: number }
	): Promise<TicketDto> {
		return this.decide(actor, ticketId, TicketApprovalStatusEnum.APPROVED, input)
	}

	async reject(
		actor: TicketActorContext,
		ticketId: string,
		input?: { comment?: string; version?: number }
	): Promise<TicketDto> {
		return this.decide(actor, ticketId, TicketApprovalStatusEnum.REJECTED, input)
	}

	private async decide(
		actor: TicketActorContext,
		ticketId: string,
		decision: TicketApprovalStatusEnum.APPROVED | TicketApprovalStatusEnum.REJECTED,
		input?: { comment?: string; version?: number }
	): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canApprove) {
			throw new ForbiddenError('No tienes permiso para aprobar o rechazar tickets.')
		}
		const detail = await this.ticketRepository.findDetailById(ticketId, { includeInternalComments: false })
		if (!detail) {
			throw new TicketDoesNotExistError(ticketId)
		}

		const pending = detail.approvals.find(a => a.status === TicketApprovalStatusEnum.PENDING)
		if (!pending) {
			throw new TicketInvalidStateTransitionError('El ticket no tiene una aprobación pendiente.')
		}
		const authorizedApprover =
			actor.isAdmin ||
			actor.canManageCrossUnit ||
			(pending.approverUserId !== null && pending.approverUserId === actor.userId) ||
			(pending.approverUnidadId !== null && isActorInUnidadScope(actor, pending.approverUnidadId))

		if (!authorizedApprover) {
			throw new ForbiddenError('No estás autorizado para decidir esta aprobación.')
		}

		const entity = Ticket.fromPrimitives(detail)
		entity.assertExpectedVersion(input?.version)
		const expectedVersion = detail.version
		const now = new Date()

		if (decision === TicketApprovalStatusEnum.APPROVED) {
			const template = await this.ticketCatalogRepository.findTemplateById(detail.templateId)
			entity.approve({
				firstResponseMinutes: template?.firstResponseMinutes ?? 60,
				resolutionMinutes: template?.resolutionMinutes ?? 480,
				now
			})
		} else {
			entity.reject({ reason: input?.comment, now })
		}

		const saved = await this.ticketRepository.save(
			entity.toPrimitives(),
			expectedVersion,
			{
				actorUserId: actor.userId,
				activityType:
					decision === TicketApprovalStatusEnum.APPROVED
						? TicketActivityTypeEnum.APPROVED
						: TicketActivityTypeEnum.REJECTED,
				description:
					decision === TicketApprovalStatusEnum.APPROVED
						? 'Ticket aprobado y enviado a la cola correspondiente.'
						: `Ticket rechazado. ${input?.comment?.trim() ?? ''}`.trim(),
				metadata: { approvalId: pending.id, comment: input?.comment?.trim() ?? null }
			},
			{
				approvalId: pending.id,
				status: decision,
				comment: input?.comment?.trim() ?? null,
				decidedByUserId: actor.userId,
				decidedAt: now
			}
		)
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)
		return saved
	}
}
