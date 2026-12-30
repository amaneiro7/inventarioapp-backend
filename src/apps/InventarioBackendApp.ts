import { Server } from './server'
import { config } from '../Contexts/Shared/infrastructure/config'
import { container } from './di/container'
import { DomainEventSubscribers } from '../Contexts/Shared/infrastructure/event/DomainEventSubscribers'
import { SharedDependencies } from './di/shared.di'
import { AuthDependencies } from './di/auth/auth.di'
import { TicketDependencies } from './di/ticket/ticket.di'
// import { DeviceDependencies } from './di/device/device.di'
// import { LocationMonitoringDependencies } from './di/location/location-monitoring.di'
// import type { DeviceMonitoringService } from '../Contexts/Device/DeviceMonitoring/application/DeviceMonitoringService'
// import type { LocationMonitoringService } from '../Contexts/Location/LocationMonitoring/application/LocationMonitoringService'
// import { DomainEventDependencies } from './di/domain-event-bus/domainEvent.di'
import type { PassportManager } from '../Contexts/Auth/infrastructure/passport'
import type { Logger } from '../Contexts/Shared/domain/Logger'
import type { CacheRepository } from '../Contexts/Shared/domain/CacheRepository'
import type { Database } from '../Contexts/Shared/domain/Database'
import type { EventBus } from '../Contexts/Shared/domain/event/EventBus'
// import type { RestartMonitoringServices } from '../Contexts/Shared/application/event/RestartMonitoringServices'
import type { RabbitMqConnection } from '../Contexts/Shared/infrastructure/event/rabbitmq/RabbitMqConnection'
import type { RabbitMQConfigurer } from '../Contexts/Shared/infrastructure/event/rabbitmq/RabbitMQConfigurer'
import type { FailoverRecoveryJob } from '../Contexts/Shared/infrastructure/event/DomainEventFailoverPublisher/FailoverRecoveryJob'
import type { TicketSlaAndAutoCloseJob } from '../Contexts/Ticket/Ticket/application/TicketSlaAndAutoCloseJob'
import type { IActiveDirectoryService } from '../Contexts/Auth/domain/repository/IActiveDirectoryService'

export class InventarioBackendApp {
	server?: Server
	private readonly logger: Logger = container.resolve(SharedDependencies.Logger)

	async start(): Promise<void> {
		try {
			const port = config.port
			this.server = new Server({ port, logger: this.logger })

			this.logger.info('Iniciando la inicialización de servicios...')

			// 1. Inicializar la base de datos y la caché primero.
			await this.initializeDBStorage()

			// 2. Inicializar el gestor de autenticación (Passport).
			const passportManager: PassportManager = container.resolve(AuthDependencies.PassportManager)
			await passportManager.initialize()
			this.logger.info('Passport manager inicializado correctamente.')

			// 2.1. Si LDAP real está habilitado, verificar conectividad con Active Directory
			if (config.ldap.useRealLdap) {
				const activeDirectoryService = container.resolve<IActiveDirectoryService>(
					AuthDependencies.ActiveDirectoryService
				)
				await activeDirectoryService.checkConnection?.()
			}

			// 3. Configurar el Event Bus y sus suscriptores.
			await this.configureEventBus()

			// 3.1. Iniciar el recuperador periódico de eventos en MongoDB (Failover)
			const failoverRecoveryJob: FailoverRecoveryJob = container.resolve(SharedDependencies.FailoverRecoveryJob)
			failoverRecoveryJob.start()

			// 3.2. Iniciar el evaluador periódico de SLA y autocierre de tickets
			const ticketSlaJob: TicketSlaAndAutoCloseJob = container.resolve(TicketDependencies.SlaAndAutoCloseJob)
			ticketSlaJob.start()
			// // 👉 3.1. Inicializar el estado de los servicios de monitoreo de forma controlada:
			// const restartMonitoring: RestartMonitoringServices = container.resolve(
			// 	DomainEventDependencies.RestartMonitoringServices
			// )

			// await restartMonitoring.init()

			// 4. Poner el servidor a escuchar SOLO después de que todo lo demás esté listo.
			await this.server.listen()
		} catch (error) {
			this.logger.error(`Ocurrió un error durante el arranque de la aplicación:, ${error as Error}`)
			// Propagar el error para que el proceso principal pueda detenerse.
			throw error
		}
	}

	get httpServer(): Server['httpServer'] | undefined {
		return this.server?.getHTTPServer()
	}

	async stop(): Promise<void> {
		this.logger.info('Iniciando el proceso de apagado (Graceful Shutdown)...')
		// const locationPingService: LocationMonitoringService = container.resolve(
		// 	LocationMonitoringDependencies.LocationMonitoringService
		// )
		// const devicePingService: DeviceMonitoringService = container.resolve(DeviceDependencies.DeviceMonitoringService)
		const cache: CacheRepository = container.resolve(SharedDependencies.CacheRepository)
		const database: Database = container.resolve(SharedDependencies.Database)
		try {
			// Detener los bucles de monitoreo
			// locationPingService.stopMonitoringLoop()
			// devicePingService.stopMonitoringLoop()
			// this.logger.info('Servicios de monitoreo detenidos.')

			// Detener el job de recuperación de failover
			const failoverRecoveryJob: FailoverRecoveryJob = container.resolve(SharedDependencies.FailoverRecoveryJob)
			failoverRecoveryJob.stop()

			// Detener el job de SLA y autocierre de tickets
			const ticketSlaJob: TicketSlaAndAutoCloseJob = container.resolve(TicketDependencies.SlaAndAutoCloseJob)
			ticketSlaJob.stop()

			// Cerrar conexiones a la base de datos y caché
			await database.close()
			await cache.close()
			this.logger.info('Conexiones de base de datos y caché cerradas.')

			// Cerrar canal y conexión de RabbitMQ:
			const rabbitMqConnection: RabbitMqConnection = container.resolve(SharedDependencies.RabbitMqConnection)
			await rabbitMqConnection.close()
			this.logger.info('Conexión a RabbitMQ cerrada.')

			// Finalmente, detener el servidor HTTP
			if (this.server) {
				await this.server.stop()
				this.logger.info('Servidor HTTP detenido.')
			}

			this.logger.info('La aplicación se ha detenido correctamente.')
		} catch (error) {
			this.logger.error(`Ocurrió un error durante el apagado de la aplicación:, ${error as Error}`)
			throw error
		}
	}

	private async initializeDBStorage(): Promise<void> {
		const database: Database = container.resolve(SharedDependencies.Database)
		const cache: CacheRepository = container.resolve(SharedDependencies.CacheRepository)
		// El método connect() ahora tiene su propia lógica de reintentos y logs.
		await database.connect()
		await cache.connect()
	}

	async configureEventBus() {
		const rabbitMqConnection: RabbitMqConnection = container.resolve(SharedDependencies.RabbitMqConnection)
		const rabbitMQConfigurer: RabbitMQConfigurer = container.resolve(SharedDependencies.RabbitMQConfigurer)
		const eventBus: EventBus = container.resolve(SharedDependencies.EventBus)

		// 1. Conectar al broker de RabbitMQ
		await rabbitMqConnection.connect()

		// 2. Obtener los suscriptores registrados en el contenedor
		const subscribers = DomainEventSubscribers.from(container)

		// 3. Declarar en RabbitMQ el Exchange principal, Dead-Letter Exchange y las colas de cada suscriptor
		await rabbitMQConfigurer.configure({
			exchange: config.rabbitmq.exchange,
			subscribers: subscribers.items
		})

		// 4. Iniciar el consumo de mensajes en cada cola
		await eventBus.addSubscribers(subscribers)
		this.logger.info('RabbitMQ Event Bus y suscriptores configurados correctamente.')
	}
	// async configureEventBus() {
	// 	const eventBus: EventBus = container.resolve(SharedDependencies.EventBus)
	// 	await eventBus.addSubscribers(DomainEventSubscribers.from(container))
	// 	this.logger.info('Event Bus configurado correctamente.')
	// }
}
