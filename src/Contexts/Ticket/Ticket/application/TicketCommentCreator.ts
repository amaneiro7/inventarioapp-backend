import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { TicketActivityTypeEnum } from '../../domain/TicketEnums'
import type { TicketActorContext, TicketCommentDto } from '../domain/entity/Ticket.dto'
import { TicketDoesNotExistError } from '../domain/errors/TicketErrors'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import { TicketCommentBody } from '../domain/valueObject/TicketCommentBody'
import { assertCanViewTicket } from './TicketScopeValidator'

export class TicketCommentCreator {
	private readonly ticketRepository: TicketRepository

	constructor({ ticketRepository }: { ticketRepository: TicketRepository }) {
		this.ticketRepository = ticketRepository
	}

	async run(
		actor: TicketActorContext,
		ticketId: string,
		input: { body: string; isInternal?: boolean }
	): Promise<TicketCommentDto> {
		const body = new TicketCommentBody(input.body)
		const isInternal = Boolean(input.isInternal)
		if (isInternal && !actor.isAdmin && !actor.canCommentInternal) {
			throw new ForbiddenError('No tienes permiso para agregar notas internas.')
		}

		const detail = await this.ticketRepository.findDetailById(ticketId, { includeInternalComments: false })
		if (!detail) {
			throw new TicketDoesNotExistError(ticketId)
		}
		assertCanViewTicket(actor, detail, detail.approvals)

		return this.ticketRepository.addComment(
			{
				ticketId,
				authorUserId: actor.userId,
				body: body.value,
				isInternal
			},
			isInternal
				? undefined
				: {
						actorUserId: actor.userId,
						activityType: TicketActivityTypeEnum.COMMENT_ADDED,
						description: 'Nuevo comentario agregado al ticket.',
						metadata: { isInternal }
					}
		)
	}
}
