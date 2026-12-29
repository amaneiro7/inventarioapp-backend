import { config } from '../../config'
import type { Logger } from '../../../domain/Logger'
import type { DomainEventFailoverPublisher } from './DomainEventFailoverPublisher'
import type { RabbitMqConnection } from '../rabbitmq/RabbitMqConnection'
import type { RabbitMqEventBus } from '../rabbitmq/RabbitMqEventBus'

const DEFAULT_INTERVAL_MS = 2 * 60 * 1000 // 2 minutos
const MAX_BACKOFF_MULTIPLIER = 8 // Máximo ~16 minutos cuando MongoDB está apagado

/**
 * @description Reintenta periódicamente publicar en RabbitMQ los eventos de dominio
 * que quedaron almacenados en MongoDB durante una caída del broker.
 */
export class FailoverRecoveryJob {
	private readonly failoverPublisher: DomainEventFailoverPublisher
	private readonly eventBus: RabbitMqEventBus
	private readonly rabbitMqConnection: RabbitMqConnection
	private readonly logger: Logger
	private timerId: NodeJS.Timeout | null = null
	private isRunning = false
	private stopped = false
	private consecutiveMongoFailures = 0

	constructor({
		failoverPublisher,
		eventBus,
		rabbitMqConnection,
		logger
	}: {
		failoverPublisher: DomainEventFailoverPublisher
		eventBus: RabbitMqEventBus
		rabbitMqConnection: RabbitMqConnection
		logger: Logger
	}) {
		this.failoverPublisher = failoverPublisher
		this.eventBus = eventBus
		this.rabbitMqConnection = rabbitMqConnection
		this.logger = logger
	}

	start(intervalMs = DEFAULT_INTERVAL_MS): void {
		if (!config.mongo.failoverEnabled) {
			this.logger.info('[FailoverRecoveryJob] Deshabilitado por configuración (MONGO_FAILOVER_ENABLED=false).')
			return
		}
		if (this.timerId) return

		this.stopped = false
		const scheduleNext = (delayMs: number): void => {
			if (this.stopped) return
			this.timerId = setTimeout(async () => {
				await this.processPendingEvents()
				const multiplier =
					this.consecutiveMongoFailures > 0
						? Math.min(2 ** (this.consecutiveMongoFailures - 1), MAX_BACKOFF_MULTIPLIER)
						: 1
				scheduleNext(intervalMs * multiplier)
			}, delayMs)
			this.timerId.unref()
		}

		// Retraso inicial amplio para dar margen a MongoDB durante arranque en frío
		scheduleNext(Math.min(30_000, intervalMs))
		this.logger.info(`[FailoverRecoveryJob] Iniciado (intervalo base: ${intervalMs / 1000}s).`)
	}

	stop(): void {
		this.stopped = true
		if (this.timerId) {
			clearTimeout(this.timerId)
			this.timerId = null
			this.logger.info('[FailoverRecoveryJob] Detenido.')
		}
	}

	async processPendingEvents(): Promise<void> {
		if (this.isRunning || !this.rabbitMqConnection.isConnected()) {
			return
		}

		this.isRunning = true
		try {
			const events = await this.failoverPublisher.consume()
			this.consecutiveMongoFailures = 0
			if (events.length === 0) return

			this.logger.info(`[FailoverRecoveryJob] Reintentando publicar ${events.length} evento(s) pendiente(s)...`)

			let recoveredCount = 0
			for (const event of events) {
				try {
					await this.eventBus.republishFailoverEvent(event)
					await this.failoverPublisher.remove(event.eventId)
					recoveredCount++
				} catch (error) {
					this.logger.error(
						`[FailoverRecoveryJob] Error republicando evento ${event.eventName} (${event.eventId}): ${error}`
					)
					// Si RabbitMQ volvió a caer, detenemos este lote y reintentamos en el próximo ciclo
					break
				}
			}

			if (recoveredCount > 0) {
				this.logger.info(
					`[FailoverRecoveryJob] ${recoveredCount} evento(s) recuperado(s) y enviado(s) a RabbitMQ.`
				)
			}
		} catch (error) {
			// Si MongoDB no está disponible, aplicamos backoff sin detener ni bloquear la aplicación principal
			this.consecutiveMongoFailures++
			const logFn =
				this.consecutiveMongoFailures === 1
					? this.logger.error.bind(this.logger)
					: this.logger.debug.bind(this.logger)
			logFn(`[FailoverRecoveryJob] MongoDB no disponible para leer failover (reintento con backoff): ${error}`)
		} finally {
			this.isRunning = false
		}
	}
}
