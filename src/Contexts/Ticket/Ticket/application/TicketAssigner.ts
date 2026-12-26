import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { EventBus } from '../../../Shared/domain/event/EventBus'
import type { Logger } from '../../../Shared/domain/Logger'
import { TicketActivityTypeEnum } from '../../domain/TicketEnums'
import { Ticket } from '../domain/entity/Ticket'
import type { TicketActorContext, TicketDto } from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import { assertTicketInUnidadScope, publishEventsBestEffort, requireTicket } from './TicketScopeValidator'

export class TicketAssigner {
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
		input: { assignedToUserId: string | null; assignedUnidadId?: string | null; version?: number }
	): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canAssign) {
			throw new ForbiddenError('No tienes permiso para asignar tickets.')
		}
		const existing = await requireTicket(this.ticketRepository, ticketId)
		assertTicketInUnidadScope(actor, existing)

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		entity.assign({
			assignedToUserId: input.assignedToUserId,
			assignedUnidadId: input.assignedUnidadId
		})

		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.ASSIGNED,
			description: input.assignedToUserId
				? `Ticket asignado al usuario ${input.assignedToUserId}.`
				: 'Ticket devuelto a la cola sin especialista asignado.',
			metadata: {
				previousAssignedToUserId: existing.assignedToUserId,
				assignedToUserId: input.assignedToUserId,
				assignedUnidadId: entity.assignedUnidadId
			}
		})
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)
		return saved
	}
}
