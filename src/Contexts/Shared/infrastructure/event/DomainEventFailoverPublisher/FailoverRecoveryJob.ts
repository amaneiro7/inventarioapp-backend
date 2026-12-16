import type { Logger } from '../../../domain/Logger'
import type { DomainEventFailoverPublisher } from './DomainEventFailoverPublisher'
import type { RabbitMqConnection } from '../rabbitmq/RabbitMqConnection'
import type { RabbitMqEventBus } from '../rabbitmq/RabbitMqEventBus'

const DEFAULT_INTERVAL_MS = 2 * 60 * 1000 // 2 minutos

/**
 * @description Reintenta periódicamente publicar en RabbitMQ los eventos de dominio
 * que quedaron almacenados en MongoDB durante una caída del broker.
 */
export class FailoverRecoveryJob {
	private readonly failoverPublisher: DomainEventFailoverPublisher
	private readonly eventBus: RabbitMqEventBus
	private readonly rabbitMqConnection: RabbitMqConnection
	private readonly logger: Logger
	private intervalId: NodeJS.Timeout | null = null
	private isRunning = false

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
		if (this.intervalId) return

		// Ejecuta una comprobación inicial tras un breve margen para dar tiempo a RabbitMQ
		void this.processPendingEvents()

		this.intervalId = setInterval(() => {
			void this.processPendingEvents()
		}, intervalMs)
		this.logger.info(`[FailoverRecoveryJob] Iniciado (intervalo: ${intervalMs / 1000}s).`)
	}

	stop(): void {
		if (this.intervalId) {
			clearInterval(this.intervalId)
			this.intervalId = null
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
				this.logger.info(`[FailoverRecoveryJob] ${recoveredCount} evento(s) recuperado(s) y enviado(s) a RabbitMQ.`)
			}
		} catch (error) {
			// Si MongoDB no está disponible, lo registramos sin tumbar la aplicación
			this.logger.error(`[FailoverRecoveryJob] No se pudieron leer eventos de failover en MongoDB: ${error}`)
		} finally {
			this.isRunning = false
		}
	}
}
