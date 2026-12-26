import type { Logger } from '../../../Shared/domain/Logger'
import type { NotificationMailer } from '../../../Shared/domain/NotificationMailer'
import { config } from '../../../Shared/infrastructure/config'
import { computeSlaStatus } from '../../domain/BusinessHoursSlaCalculator'
import { TicketActivityTypeEnum, TicketSlaStatusEnum } from '../../domain/TicketEnums'
import { Ticket } from '../domain/entity/Ticket'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import type { TicketSlaJobRunResult } from '../domain/entity/Ticket.dto'

/**
 * @class TicketSlaAndAutoCloseJob
 * @description Evaluates SLA status transitions (`AT_RISK` / `BREACHED`) on active tickets and
 * auto-closes `RESOLVED` tickets whose 3-business-day confirmation window has elapsed.
 */
export class TicketSlaAndAutoCloseJob {
	private readonly ticketRepository: TicketRepository
	private readonly notificationMailer?: NotificationMailer
	private readonly logger: Logger
	private timerId: NodeJS.Timeout | null = null
	private isRunning = false
	private stopped = false

	constructor({
		ticketRepository,
		notificationMailer,
		logger
	}: {
		ticketRepository: TicketRepository
		notificationMailer?: NotificationMailer
		logger: Logger
	}) {
		this.ticketRepository = ticketRepository
		this.notificationMailer = notificationMailer
		this.logger = logger
	}

	start(intervalMs = config.ticketSlaJobIntervalMs): void {
		if (!config.ticketSlaJobEnabled) {
			this.logger.info(
				'[TicketSlaAndAutoCloseJob] Deshabilitado por configuración (TICKET_SLA_JOB_ENABLED=false).'
			)
			return
		}
		if (this.timerId) return

		this.stopped = false
		const scheduleNext = (delayMs: number): void => {
			if (this.stopped) return
			this.timerId = setTimeout(async () => {
				await this.runOnce()
				scheduleNext(intervalMs)
			}, delayMs)
			this.timerId.unref()
		}

		scheduleNext(Math.min(15_000, intervalMs))
		this.logger.info(`[TicketSlaAndAutoCloseJob] Iniciado (intervalo: ${intervalMs / 1000}s).`)
	}

	stop(): void {
		this.stopped = true
		if (this.timerId) {
			clearTimeout(this.timerId)
			this.timerId = null
			this.logger.info('[TicketSlaAndAutoCloseJob] Detenido.')
		}
	}

	async runOnce(now = new Date()): Promise<TicketSlaJobRunResult> {
		const result: TicketSlaJobRunResult = {
			evaluatedSla: 0,
			transitionedToAtRisk: 0,
			transitionedToBreached: 0,
			autoClosed: 0,
			errors: 0
		}

		if (this.isRunning) {
			return result
		}

		this.isRunning = true
		try {
			// Fase 1: Evaluación SLA en tickets activos (OPEN / IN_PROGRESS)
			const activeTickets = await this.ticketRepository.findActiveForSlaEvaluation()
			result.evaluatedSla = activeTickets.length

			for (const ticket of activeTickets) {
				const nextSlaStatus = computeSlaStatus({
					now,
					createdAt: new Date(ticket.createdAt),
					resolutionDueAt: ticket.resolutionDueAt ? new Date(ticket.resolutionDueAt) : null,
					pausedAt: null,
					resolvedAt: null
				})

				if (nextSlaStatus === ticket.slaStatus) {
					continue
				}
				if (nextSlaStatus !== TicketSlaStatusEnum.AT_RISK && nextSlaStatus !== TicketSlaStatusEnum.BREACHED) {
					continue
				}

				try {
					const isBreached = nextSlaStatus === TicketSlaStatusEnum.BREACHED
					await this.ticketRepository.save(
						{
							...ticket,
							slaStatus: nextSlaStatus,
							version: ticket.version + 1,
							updatedAt: now
						},
						ticket.version,
						{
							actorUserId: null,
							activityType: isBreached
								? TicketActivityTypeEnum.SLA_BREACHED
								: TicketActivityTypeEnum.STATUS_CHANGED,
							description: isBreached
								? `SLA vencido para el ticket ${ticket.code}.`
								: `SLA en riesgo para el ticket ${ticket.code}.`,
							metadata: {
								previousSlaStatus: ticket.slaStatus,
								newSlaStatus: nextSlaStatus,
								automated: true
							}
						}
					)

					if (isBreached) {
						result.transitionedToBreached += 1
						await this.notifySlaBreachedBestEffort(ticket.code, ticket.title)
					} else {
						result.transitionedToAtRisk += 1
					}
				} catch (error) {
					result.errors += 1
					this.logger.error(
						`[TicketSlaAndAutoCloseJob] Error actualizando SLA del ticket ${ticket.code}: ${String(error)}`
					)
				}
			}

			// Fase 2: Autocierre de tickets RESOLVED vencido el plazo de 3 días hábiles
			const readyToClose = await this.ticketRepository.findResolvedReadyForAutoClose(now)
			for (const ticket of readyToClose) {
				try {
					const entity = Ticket.fromPrimitives(ticket)
					entity.close({ now })
					await this.ticketRepository.save(entity.toPrimitives(), ticket.version, {
						actorUserId: null,
						activityType: TicketActivityTypeEnum.STATUS_CHANGED,
						description:
							'Ticket cerrado automáticamente tras vencer el plazo de confirmación (3 días hábiles).',
						metadata: { autoClosed: true }
					})
					result.autoClosed += 1
				} catch (error) {
					result.errors += 1
					this.logger.error(
						`[TicketSlaAndAutoCloseJob] Error cerrando automáticamente el ticket ${ticket.code}: ${String(error)}`
					)
				}
			}
		} catch (error) {
			result.errors += 1
			this.logger.error(
				`[TicketSlaAndAutoCloseJob] Error general durante el ciclo SLA/Autocierre: ${String(error)}`
			)
		} finally {
			this.isRunning = false
		}

		return result
	}

	private async notifySlaBreachedBestEffort(code: string, title: string): Promise<void> {
		if (!this.notificationMailer || !config.smtpEmail) {
			return
		}
		try {
			await this.notificationMailer.send({
				to: config.smtpEmail,
				subject: `[SLA VENCIDO] ${code}: ${title}`,
				text: `El ticket ${code} ("${title}") ha superado su fecha límite de resolución.`
			})
		} catch (error) {
			this.logger.error(`[TicketSlaAndAutoCloseJob] Error enviando alerta SLA de ${code}: ${String(error)}`)
		}
	}
}
