import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { EventBus } from '../../../Shared/domain/event/EventBus'
import type { Logger } from '../../../Shared/domain/Logger'
import { TicketActivityTypeEnum } from '../../domain/TicketEnums'
import { Ticket } from '../domain/entity/Ticket'
import type { TicketActorContext, TicketDto } from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import { publishEventsBestEffort, requireTicket } from './TicketScopeValidator'

export class TicketCsatSubmitter {
	private readonly ticketRepository: TicketRepository
	private readonly eventBus?: EventBus
	private readonly logger?: Logger

	constructor({
		ticketRepository,
		eventBus,
		logger
	}: {
		ticketRepository: TicketRepository
		eventBus?: EventBus
		logger?: Logger
	}) {
		this.ticketRepository = ticketRepository
		this.eventBus = eventBus
		this.logger = logger
	}

	async run(
		actor: TicketActorContext,
		ticketId: string,
		input: { rating: number; comment?: string | null }
	): Promise<TicketDto> {
		const existing = await requireTicket(this.ticketRepository, ticketId)
		const isOwner = existing.reporterUserId === actor.userId || existing.affectedEmployeeId === actor.employeeId
		if (!isOwner && !actor.isAdmin) {
			throw new ForbiddenError('Solo el solicitante o el empleado afectado puede calificar este ticket.')
		}

		const entity = Ticket.fromPrimitives(existing)
		const expectedVersion = existing.version
		entity.submitCsat({ rating: input.rating, comment: input.comment })

		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.CSAT_SUBMITTED,
			description: `Calificación CSAT registrada: ${input.rating}/5.`,
			metadata: { rating: input.rating, comment: input.comment?.trim() ?? null }
		})
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)
		return saved
	}
}
