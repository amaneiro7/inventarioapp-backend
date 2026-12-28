import { AppSettingsUpdaterDomainEvent } from '../../../AppSettings/domain/event/AppSettingsUpdaterDomainEvent'
import { AppSettingKeys } from '../../../AppSettings/domain/entity/SettingsKeys'
import { SettingsValue } from '../../../AppSettings/domain/valueObject/SettingsValue'
import { type DeviceMonitoringService } from '../../../Device/DeviceMonitoring/application/DeviceMonitoringService'
import { type SettingsFinder } from '../../../AppSettings/application/SettingsFinder'
import { type LocationMonitoringService } from '../../../Location/LocationMonitoring/application/LocationMonitoringService'
import { type DomainEventSubscriber } from '../../domain/event/DomainEventSubscriber'
import { type Logger } from '../../domain/Logger'
import { type DomainEventClass } from '../../domain/event/DomainEvent'

export class RestartMonitoringServices implements DomainEventSubscriber<AppSettingsUpdaterDomainEvent> {
	private readonly deviceMonitoringService: DeviceMonitoringService
	private readonly locationMonitoringService: LocationMonitoringService
	private readonly logger: Logger
	private readonly settingsFinder: SettingsFinder
	// Definimos explícitamente las claves que nos interesan
	private readonly relevantKeys: Set<string> = new Set([
		AppSettingKeys.LOCATION_MONITORING.ENABLED,
		AppSettingKeys.DEVICE_MONITORING.ENABLED,
		AppSettingKeys.DEVICE_MONITORING.DISABLE_TIME_CHECKS,
		AppSettingKeys.LOCATION_MONITORING.DISABLE_TIME_CHECKS
	])

	constructor({
		deviceMonitoringService,
		locationMonitoringService,
		logger,
		settingsFinder
	}: {
		deviceMonitoringService: DeviceMonitoringService
		locationMonitoringService: LocationMonitoringService
		logger: Logger
		settingsFinder: SettingsFinder
	}) {
		this.deviceMonitoringService = deviceMonitoringService
		this.locationMonitoringService = locationMonitoringService
		this.logger = logger
		this.settingsFinder = settingsFinder

		// Inicializamos el estado de los servicios al instanciar el suscriptor.
		// Usamos un IIFE para poder usar async en el constructor.
		// ;(async () => {
		// 	await this.initializeServicesState()
		// })().catch(error => {
		// 	this.logger.error(`[RestartMonitoringServices] Error during initial state setup: ${error as string}`)
		// })
	}

	// --- Domain Event Handlers ---

	async on(event: AppSettingsUpdaterDomainEvent): Promise<void> {
		const { key, value } = event

		// Si la clave del evento no es una de las que nos interesan, salimos inmediatamente.
		if (!this.relevantKeys.has(key)) {
			return
		}

		this.logger.info(`[RestartMonitoringServices] Relevant setting changed: ${key}. Processing...`)

		const isEnabled = new SettingsValue(value).asBoolean()

		switch (key) {
			case AppSettingKeys.LOCATION_MONITORING.ENABLED:
				await this.handleLocationMonitoring(key, isEnabled)
				break
			case AppSettingKeys.DEVICE_MONITORING.ENABLED:
				await this.handleDeviceMonitoring(key, isEnabled)
				break
			case AppSettingKeys.LOCATION_MONITORING.DISABLE_TIME_CHECKS:
				await this.locationMonitoringService.restartMonitoringLoop({ showLogs: false })
				break
			case AppSettingKeys.DEVICE_MONITORING.DISABLE_TIME_CHECKS:
				await this.deviceMonitoringService.restartMonitoringLoop({ showLogs: false })
				break
		}
	}

	// Le decimos al Event Bus que solo queremos escuchar este evento
	subscribedTo(): DomainEventClass[] {
		return [AppSettingsUpdaterDomainEvent]
	}

	// --- Private Logic ---

	/**
	 * @description Comprueba el estado inicial de la configuración y arranca los servicios si es necesario.
	 * Se ejecuta una sola vez cuando la aplicación se inicia.
	 */
	public async init(): Promise<void> {
		try {
			this.logger.info('[RestartMonitoringServices] Initializing monitoring services state...')

			const isLocationEnabled = await this.isSettingEnabled(AppSettingKeys.LOCATION_MONITORING.ENABLED, false)
			await this.handleLocationMonitoring(AppSettingKeys.LOCATION_MONITORING.ENABLED, isLocationEnabled)

			const isDeviceEnabled = await this.isSettingEnabled(AppSettingKeys.DEVICE_MONITORING.ENABLED, false)
			await this.handleDeviceMonitoring(AppSettingKeys.DEVICE_MONITORING.ENABLED, isDeviceEnabled)
		} catch (error) {
			this.logger.error(`[RestartMonitoringServices] Error during initial state setup: ${error as string}`)
		}
	}

	private async isSettingEnabled(key: string, fallback: boolean): Promise<boolean> {
		try {
			return await this.settingsFinder.findAsBoolean({ key, fallback })
		} catch (error) {
			this.logger.error(`[RestartMonitoringServices] Error fetching setting "${key}": ${error as string}`)
			return fallback
		}
	}

	private async handleLocationMonitoring(key: string, isEnabled: boolean): Promise<void> {
		this.logger.info(`[MonitoringServices] Setting: ${key} | State: ${isEnabled ? 'ACTIVE' : 'INACTIVE'}.`)
		try {
			if (isEnabled) {
				await this.locationMonitoringService.startMonitoringLoop({ showLogs: false })
			} else {
				await this.locationMonitoringService.stopMonitoringLoop()
			}
		} catch (error) {
			this.logger.error(
				`[MonitoringServices] Error updating location monitoring state for "${key}": ${error instanceof Error ? error.message : String(error)}`
			)
		}
	}

	private async handleDeviceMonitoring(key: string, isEnabled: boolean): Promise<void> {
		this.logger.info(`[MonitoringServices] Setting: ${key} | State: ${isEnabled ? 'ACTIVE' : 'INACTIVE'}.`)
		try {
			if (isEnabled) {
				await this.deviceMonitoringService.startMonitoringLoop({ showLogs: false })
			} else {
				await this.deviceMonitoringService.stopMonitoringLoop()
			}
		} catch (error) {
			this.logger.error(
				`[MonitoringServices] Error updating device monitoring state for "${key}": ${error instanceof Error ? error.message : String(error)}`
			)
		}
	}
}
