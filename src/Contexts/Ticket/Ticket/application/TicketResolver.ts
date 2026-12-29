import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { EventBus } from '../../../Shared/domain/event/EventBus'
import type { Logger } from '../../../Shared/domain/Logger'
import type { NotificationMailer } from '../../../Shared/domain/NotificationMailer'
import type { EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { KnownError } from '../../../KnowledgeBase/KnownError/domain/entity/KnownError'
import type { KnownErrorRepository } from '../../../KnowledgeBase/KnownError/domain/repository/KnownErrorRepository'
import { TicketActivityTypeEnum, TicketStatusEnum } from '../../domain/TicketEnums'
import { Ticket } from '../domain/entity/Ticket'
import type { TicketActorContext, TicketDto } from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import {
	assertTicketInUnidadScope,
	notifyBestEffort,
	publishEventsBestEffort,
	requireTicket
} from './TicketScopeValidator'

export class TicketResolver {
	private readonly ticketRepository: TicketRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly knownErrorRepository?: KnownErrorRepository
	private readonly eventBus?: EventBus
	private readonly notificationMailer?: NotificationMailer
	private readonly logger?: Logger

	constructor({
		ticketRepository,
		employeeRepository,
		knownErrorRepository,
		eventBus,
		notificationMailer,
		logger
	}: {
		ticketRepository: TicketRepository
		employeeRepository: EmployeeRepository
		knownErrorRepository?: KnownErrorRepository
		eventBus?: EventBus
		notificationMailer?: NotificationMailer
		logger?: Logger
	}) {
		this.ticketRepository = ticketRepository
		this.employeeRepository = employeeRepository
		this.knownErrorRepository = knownErrorRepository
		this.eventBus = eventBus
		this.notificationMailer = notificationMailer
		this.logger = logger
	}

	async resolve(
		actor: TicketActorContext,
		ticketId: string,
		input: { resolutionSummary: string; knownErrorId?: string | null; version?: number }
	): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canResolve) {
			throw new ForbiddenError('No tienes permiso para resolver tickets.')
		}
		const existing = await requireTicket(this.ticketRepository, ticketId)
		assertTicketInUnidadScope(actor, existing)

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		entity.resolve({
			resolutionSummary: input.resolutionSummary,
			knownErrorId: input.knownErrorId
		})

		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.STATUS_CHANGED,
			description: `Ticket resuelto: ${input.resolutionSummary.trim()}`,
			metadata: {
				previousStatus: existing.status,
				newStatus: TicketStatusEnum.RESOLVED,
				slaStatus: entity.toPrimitives().slaStatus
			}
		})

		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)

		if (input.knownErrorId && input.knownErrorId !== existing.knownErrorId && this.knownErrorRepository) {
			try {
				const knownErrorDto = await this.knownErrorRepository.findById(input.knownErrorId)
				if (knownErrorDto) {
					const knownError = KnownError.fromPrimitives(knownErrorDto)
					knownError.incrementOccurrence()
					await this.knownErrorRepository.save(knownError.toPrimitives())
					await publishEventsBestEffort(this.eventBus, knownError.pullDomainEvents(), this.logger)
				}
			} catch (error) {
				this.logger?.error(
					`[TicketResolver] No se pudo incrementar occurrenceCount del KnownError ${input.knownErrorId}: ${
						error instanceof Error ? error.message : String(error)
					}`
				)
			}
		}

		const affected = await this.employeeRepository.findById(saved.affectedEmployeeId)
		await notifyBestEffort(
			this.notificationMailer,
			{
				to: affected?.email,
				subject: `[${saved.code}] Tu solicitud fue resuelta`,
				text: `El ticket ${saved.code} ha sido resuelto: ${saved.resolutionSummary ?? ''}`
			},
			this.logger
		)

		return saved
	}

	async reopen(
		actor: TicketActorContext,
		ticketId: string,
		input?: { reason?: string; version?: number }
	): Promise<TicketDto> {
		const existing = await requireTicket(this.ticketRepository, ticketId)
		const isOwner = existing.reporterUserId === actor.userId || existing.affectedEmployeeId === actor.employeeId
		if (!actor.isAdmin && !actor.canResolve && !actor.canAssign && !isOwner) {
			throw new ForbiddenError('No tienes permiso para reabrir este ticket.')
		}
		if (!isOwner) {
			assertTicketInUnidadScope(actor, existing)
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input?.version)
		const expectedVersion = existing.version

		entity.reopen()
		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.STATUS_CHANGED,
			description: input?.reason?.trim() ? `Ticket reabierto: ${input.reason.trim()}` : 'Ticket reabierto.',
			metadata: { previousStatus: existing.status, newStatus: entity.status }
		})
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)
		return saved
	}

	async close(actor: TicketActorContext, ticketId: string, input?: { version?: number }): Promise<TicketDto> {
		const existing = await requireTicket(this.ticketRepository, ticketId)
		const isOwner = existing.reporterUserId === actor.userId || existing.affectedEmployeeId === actor.employeeId
		if (!actor.isAdmin && !actor.canClose && !isOwner) {
			throw new ForbiddenError('No tienes permiso para cerrar este ticket.')
		}
		if (!isOwner) {
			assertTicketInUnidadScope(actor, existing)
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input?.version)
		const expectedVersion = existing.version

		entity.close()
		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.STATUS_CHANGED,
			description: 'Ticket cerrado.',
			metadata: { previousStatus: existing.status, newStatus: TicketStatusEnum.CLOSED }
		})
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)
		return saved
	}

	async cancel(
		actor: TicketActorContext,
		ticketId: string,
		input: { reason: string; version?: number }
	): Promise<TicketDto> {
		const existing = await requireTicket(this.ticketRepository, ticketId)
		const isReporterAllowed =
			existing.reporterUserId === actor.userId &&
			(existing.status === TicketStatusEnum.PENDING_APPROVAL || existing.status === TicketStatusEnum.OPEN)
		if (!actor.isAdmin && !actor.canCancel && !isReporterAllowed) {
			throw new ForbiddenError('No tienes permiso para cancelar este ticket.')
		}
		if (!isReporterAllowed) {
			assertTicketInUnidadScope(actor, existing)
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		entity.cancel({ reason: input.reason })
		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.STATUS_CHANGED,
			description: `Ticket cancelado. Motivo: ${input.reason.trim()}`,
			metadata: { previousStatus: existing.status, newStatus: TicketStatusEnum.CANCELLED }
		})
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)
		return saved
	}
}
