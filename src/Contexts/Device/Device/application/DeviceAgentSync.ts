import { sequelize } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { DeviceModel } from '../infrastructure/sequelize/schema/DeviceSchema'
import { DeviceComputerModel } from '../infrastructure/sequelize/schema/DeviceComputerSchema'
import { type DeviceDto, type DevicePrimitives } from '../domain/dto/Device.dto'
import { type DeviceRepository } from '../domain/repository/DeviceRepository'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { type Logger } from '../../../Shared/domain/Logger'
import { DeviceUpdatedDomainEvent } from '../domain/event/DeviceUpdatedDomainEvent'
import { type EventBus } from '../../../Shared/domain/event/EventBus'

export interface AgentInventorySyncPayload {
	serial: string
	computerName?: string
	ipAddress?: string
	macAddress?: string
	ramGb?: number
	loggedUser?: string
	osName?: string
	osVersion?: string
	osBuild?: string
	processor?: string
}

export interface AgentInventorySyncResult {
	matched: boolean
	action: 'updated' | 'unchanged' | 'unregistered'
	deviceId?: string
	updatedFields: string[]
	message?: string
}

export class DeviceAgentSync {
	private readonly deviceRepository: DeviceRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly eventBus?: EventBus
	private readonly logger?: Logger

	constructor({
		deviceRepository,
		employeeRepository,
		eventBus,
		logger
	}: {
		deviceRepository: DeviceRepository
		employeeRepository: EmployeeRepository
		eventBus?: EventBus
		logger?: Logger
	}) {
		this.deviceRepository = deviceRepository
		this.employeeRepository = employeeRepository
		this.eventBus = eventBus
		this.logger = logger
	}

	async run(payload: AgentInventorySyncPayload): Promise<AgentInventorySyncResult> {
		const serial = payload.serial?.trim()
		const computerName = payload.computerName?.trim()

		let device: DeviceDto | null = serial ? await this.deviceRepository.searchBySerial(serial) : null
		if (!device && computerName) {
			device = await this.deviceRepository.searchByComputerName(computerName)
		}

		if (!device) {
			return {
				matched: false,
				action: 'unregistered',
				updatedFields: [],
				message: 'Equipo no registrado en inventario; requiere alta inicial.'
			}
		}

		const deviceUpdates: Record<string, unknown> = {}
		const computerUpdates: Record<string, unknown> = {}
		const changes: Array<{ field: string; oldValue: unknown; newValue: unknown }> = []

		if (device.computer) {
			if (payload.ipAddress && payload.ipAddress.trim() !== device.computer.ipAddress) {
				const nextIp = payload.ipAddress.trim()
				computerUpdates.ipAddress = nextIp
				changes.push({ field: 'ipAddress', oldValue: device.computer.ipAddress, newValue: nextIp })
			}
			if (
				payload.macAddress &&
				payload.macAddress.trim().toUpperCase() !== device.computer.macAddress?.toUpperCase()
			) {
				const nextMac = payload.macAddress.trim().toUpperCase()
				computerUpdates.macAddress = nextMac
				changes.push({ field: 'macAddress', oldValue: device.computer.macAddress, newValue: nextMac })
			}
			if (computerName && computerName !== device.computer.computerName) {
				computerUpdates.computerName = computerName
				changes.push({ field: 'computerName', oldValue: device.computer.computerName, newValue: computerName })
			}
			if (
				typeof payload.ramGb === 'number' &&
				Number.isFinite(payload.ramGb) &&
				payload.ramGb > 0 &&
				payload.ramGb !== Number(device.computer.memoryRamCapacity)
			) {
				computerUpdates.memoryRamCapacity = payload.ramGb
				changes.push({
					field: 'memoryRamCapacity',
					oldValue: device.computer.memoryRamCapacity,
					newValue: payload.ramGb
				})
			}
		}

		if (payload.loggedUser && payload.loggedUser.trim()) {
			const cleanUser = payload.loggedUser.trim().toLowerCase()
			const employee = await this.employeeRepository.findByUserName(cleanUser)
			if (employee && employee.isStillWorking && employee.id !== device.employeeId) {
				deviceUpdates.employeeId = employee.id
				changes.push({ field: 'employeeId', oldValue: device.employeeId, newValue: employee.id })
			}
		}

		if (changes.length === 0) {
			return {
				matched: true,
				action: 'unchanged',
				deviceId: device.id,
				updatedFields: []
			}
		}

		await sequelize.transaction(async transaction => {
			if (Object.keys(deviceUpdates).length > 0) {
				await DeviceModel.update(deviceUpdates, { where: { id: device.id }, transaction })
			}
			if (Object.keys(computerUpdates).length > 0) {
				await DeviceComputerModel.update(computerUpdates, { where: { deviceId: device.id }, transaction })
			}
		})

		const updatedFields = changes.map(c => c.field)
		if (this.eventBus) {
			const oldEntity = device as unknown as DevicePrimitives
			const newEntity = { ...device, ...deviceUpdates } as unknown as DevicePrimitives
			await this.eventBus
				.publish([
					new DeviceUpdatedDomainEvent({
						aggregateId: device.id,
						serial: device.serial,
						activo: device.activo,
						oldEntity,
						newEntity,
						changes
					})
				])
				.catch(err => {
					this.logger?.error(`[DeviceAgentSync] Error publicando evento de actualización: ${err}`)
				})
		}

		return {
			matched: true,
			action: 'updated',
			deviceId: device.id,
			updatedFields
		}
	}
}
