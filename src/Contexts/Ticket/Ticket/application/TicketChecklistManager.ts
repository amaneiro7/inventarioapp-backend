import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { TicketActorContext, TicketChecklistItemDto } from '../domain/entity/Ticket.dto'
import { TicketChecklistItemDoesNotExistError } from '../domain/errors/TicketErrors'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import { assertTicketInUnidadScope, requireTicket } from './TicketScopeValidator'

export class TicketChecklistManager {
	private readonly ticketRepository: TicketRepository

	constructor({ ticketRepository }: { ticketRepository: TicketRepository }) {
		this.ticketRepository = ticketRepository
	}

	async toggle(
		actor: TicketActorContext,
		ticketId: string,
		itemId: string,
		isCompleted: boolean
	): Promise<TicketChecklistItemDto> {
		if (!actor.isAdmin && !actor.canUpdate && !actor.canResolve) {
			throw new ForbiddenError('No tienes permiso para actualizar el checklist del ticket.')
		}
		const existing = await requireTicket(this.ticketRepository, ticketId)
		assertTicketInUnidadScope(actor, existing)

		const updated = await this.ticketRepository.updateChecklistItem({
			ticketId,
			itemId,
			isCompleted,
			completedByUserId: actor.userId,
			completedAt: new Date()
		})
		if (!updated) {
			throw new TicketChecklistItemDoesNotExistError(itemId)
		}
		return updated
	}
}
