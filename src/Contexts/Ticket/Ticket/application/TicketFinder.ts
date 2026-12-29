import type { TicketActorContext, TicketDetailDto } from '../domain/entity/Ticket.dto'
import { TicketDoesNotExistError } from '../domain/errors/TicketErrors'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import { assertCanViewTicket } from './TicketScopeValidator'

export class TicketFinder {
	private readonly ticketRepository: TicketRepository

	constructor({ ticketRepository }: { ticketRepository: TicketRepository }) {
		this.ticketRepository = ticketRepository
	}

	async run(actor: TicketActorContext, ticketId: string): Promise<TicketDetailDto> {
		const includeInternal = actor.isAdmin || actor.canCommentInternal
		const detail = await this.ticketRepository.findDetailById(ticketId, {
			includeInternalComments: includeInternal
		})
		if (!detail) {
			throw new TicketDoesNotExistError(ticketId)
		}
		assertCanViewTicket(actor, detail, detail.approvals)
		return detail
	}
}
