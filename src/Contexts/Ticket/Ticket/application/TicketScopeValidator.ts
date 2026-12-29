import type { DomainEvent } from '../../../Shared/domain/event/DomainEvent'
import type { EventBus } from '../../../Shared/domain/event/EventBus'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { Logger } from '../../../Shared/domain/Logger'
import type { NotificationMailer } from '../../../Shared/domain/NotificationMailer'
import { UserTypeEnum } from '../../../User/user/domain/valueObject/UserType'
import { TicketApprovalStatusEnum, TicketVisibilityScopeEnum } from '../../domain/TicketEnums'
import type { TicketTemplateDto } from '../../Catalog/domain/entity/TicketCatalog.dto'
import type { TicketActorContext, TicketApprovalDto, TicketDto } from '../domain/entity/Ticket.dto'
import { TicketDoesNotExistError } from '../domain/errors/TicketErrors'
import type { TicketRepository } from '../domain/repository/TicketRepository'

export function isActorInUnidadScope(actor: TicketActorContext, unidadId: string | null): boolean {
	if (!unidadId) return false
	if (actor.accessibleUnidadIds.length > 0) {
		return actor.accessibleUnidadIds.includes(unidadId)
	}
	return actor.unidadId === unidadId
}

export function assertTicketInUnidadScope(actor: TicketActorContext, ticket: TicketDto): void {
	if (actor.isAdmin || actor.canManageCrossUnit) return
	if (ticket.assignedToUserId === actor.userId) return
	if (!isActorInUnidadScope(actor, ticket.assignedUnidadId)) {
		throw new ForbiddenError('No puedes operar sobre un ticket fuera de tu unidad jerárquica.')
	}
}

export function assertCanViewTicket(
	actor: TicketActorContext,
	ticket: TicketDto,
	approvals: TicketApprovalDto[]
): void {
	if (actor.isAdmin || actor.canManageCrossUnit) return
	if (ticket.reporterUserId === actor.userId) return
	if (ticket.affectedEmployeeId === actor.employeeId) return
	if (ticket.assignedToUserId === actor.userId) return
	if (
		(actor.canReadList || actor.canRead) &&
		ticket.assignedUnidadId &&
		isActorInUnidadScope(actor, ticket.assignedUnidadId)
	) {
		return
	}
	if (
		actor.canApprove &&
		approvals.some(
			a =>
				a.status === TicketApprovalStatusEnum.PENDING &&
				((a.approverUserId !== null && a.approverUserId === actor.userId) ||
					(a.approverUnidadId !== null && isActorInUnidadScope(actor, a.approverUnidadId)))
		)
	) {
		return
	}
	throw new ForbiddenError('No tienes permiso para ver este ticket.')
}

export function assertTemplateVisibleForActor(actor: TicketActorContext, template: TicketTemplateDto): void {
	if (actor.isAdmin) return
	if (template.visibilityScope === TicketVisibilityScopeEnum.ALL_USERS) return

	const isInternal = actor.userType === UserTypeEnum.STAFF || actor.userType === UserTypeEnum.SYSTEM
	if (template.visibilityScope === TicketVisibilityScopeEnum.INTERNAL_ONLY) {
		if (!isInternal) {
			throw new ForbiddenError('Esta plantilla solo está disponible para personal interno.')
		}
		return
	}

	if (template.visibilityScope === TicketVisibilityScopeEnum.RESTRICTED_UNITS) {
		if (!actor.unidadId || !template.allowedCreatorUnidadIds.includes(actor.unidadId)) {
			throw new ForbiddenError('Tu unidad no está autorizada para crear tickets con esta plantilla.')
		}
	}
}

export async function requireTicket(ticketRepository: TicketRepository, ticketId: string): Promise<TicketDto> {
	const ticket = await ticketRepository.findById(ticketId)
	if (!ticket) {
		throw new TicketDoesNotExistError(ticketId)
	}
	return ticket
}

export async function publishEventsBestEffort(
	eventBus: EventBus | undefined,
	events: DomainEvent[],
	logger?: Logger
): Promise<void> {
	if (!eventBus || events.length === 0) return
	try {
		await eventBus.publish(events)
	} catch (error) {
		logger?.error(`[Tickets] Error publicando eventos de dominio: ${String(error)}`)
	}
}

export async function notifyBestEffort(
	notificationMailer: NotificationMailer | undefined,
	{ to, subject, text }: { to?: string | null; subject: string; text: string },
	logger?: Logger
): Promise<void> {
	if (!notificationMailer || !to) return
	try {
		await notificationMailer.send({ to, subject, text })
	} catch (error) {
		logger?.error(`[Tickets] Error enviando notificación a '${to}': ${String(error)}`)
	}
}
