import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { EventBus } from '../../../Shared/domain/event/EventBus'
import type { Logger } from '../../../Shared/domain/Logger'
import { TicketActivityTypeEnum } from '../../domain/TicketEnums'
import { Ticket } from '../domain/entity/Ticket'
import type { TicketActorContext, TicketDto } from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import { assertTicketInUnidadScope, publishEventsBestEffort, requireTicket } from './TicketScopeValidator'

export class TicketSlaPauser {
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

	async pause(
		actor: TicketActorContext,
		ticketId: string,
		input?: { reason?: string; version?: number }
	): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canUpdate && !actor.canResolve) {
			throw new ForbiddenError('No tienes permiso para pausar este ticket.')
		}
		const existing = await requireTicket(this.ticketRepository, ticketId)
		assertTicketInUnidadScope(actor, existing)

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input?.version)
		const expectedVersion = existing.version

		entity.pauseForUser()
		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.SLA_PAUSED,
			description: input?.reason?.trim()
				? `Ticket en espera del usuario (SLA pausado): ${input.reason.trim()}`
				: 'Ticket en espera del usuario (SLA pausado).',
			metadata: { reason: input?.reason?.trim() ?? null }
		})
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)
		return saved
	}

	async resume(actor: TicketActorContext, ticketId: string, input?: { version?: number }): Promise<TicketDto> {
		const existing = await requireTicket(this.ticketRepository, ticketId)
		const isReporter = existing.reporterUserId === actor.userId
		if (!actor.isAdmin && !actor.canUpdate && !actor.canResolve && !isReporter) {
			throw new ForbiddenError('No tienes permiso para reanudar este ticket.')
		}
		if (!isReporter) {
			assertTicketInUnidadScope(actor, existing)
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input?.version)
		const expectedVersion = existing.version

		const pausedDeltaMinutes = entity.resumeFromUser()
		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.SLA_RESUMED,
			description: `Ticket reanudado. SLA desplazado ${pausedDeltaMinutes} minutos hábiles.`,
			metadata: { pausedDeltaMinutes }
		})
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)
		return saved
	}
}
