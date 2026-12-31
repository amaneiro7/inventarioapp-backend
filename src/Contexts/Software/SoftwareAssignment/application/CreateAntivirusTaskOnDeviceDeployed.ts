import { type DomainEvent, type DomainEventClass } from '../../../Shared/domain/event/DomainEvent'
import { type DomainEventSubscriber } from '../../../Shared/domain/event/DomainEventSubscriber'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { type Logger } from '../../../Shared/domain/Logger'
import { type NotificationMailer } from '../../../Shared/domain/NotificationMailer'
import { type SettingsFinder } from '../../../AppSettings/application/SettingsFinder'
import { AppSettingDefaults, AppSettingKeys } from '../../../AppSettings/domain/entity/SettingsKeys'
import { DeviceCreatedDomainEvent } from '../../../Device/Device/domain/event/DeviceCreatedDomainEvent'
import { DeviceUpdatedDomainEvent } from '../../../Device/Device/domain/event/DeviceUpdatedDomainEvent'
import { COMPUTER_CATEGORIES } from '../../../Device/Device/domain/service/DeviceConsistencyValidator'
import { StatusOptions } from '../../../Device/Status/domain/StatusOptions'
import { Todo } from '../../../Todo/domain/entity/Todo'
import { type TodoRepository } from '../../../Todo/domain/repository/TodoRepository'
import { TaskPriorityEnum } from '../../../Todo/domain/valueObject/TaskPriority'
import { TaskStatusEnum } from '../../../Todo/domain/valueObject/TaskStatus'
import { TaskVisibilityEnum } from '../../../Todo/domain/valueObject/TaskVisibility'
import { SoftwareTypeEnum } from '../../Software/domain/entity/Software.dto'
import { type SoftwareAssignmentRepository } from '../domain/repository/SoftwareAssignmentRepository'

export const ANTIVIRUS_TASK_TITLE_PREFIX = '[Antivirus]'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * @class CreateAntivirusTaskOnDeviceDeployed
 * @description Creates a TEAM To-Do task for the Security unit when a computer device is deployed
 * (created as INUSE or transitioned to INUSE) without an active antivirus assignment.
 * Automatically skipped during bulk Excel imports (`suppressSecurityAlert: true`).
 */
export class CreateAntivirusTaskOnDeviceDeployed implements DomainEventSubscriber<
	DeviceCreatedDomainEvent | DeviceUpdatedDomainEvent
> {
	private readonly settingsFinder: SettingsFinder
	private readonly softwareAssignmentRepository: SoftwareAssignmentRepository
	private readonly todoRepository: TodoRepository
	private readonly eventBus: EventBus
	private readonly notificationMailer: NotificationMailer
	private readonly logger: Logger

	constructor({
		settingsFinder,
		softwareAssignmentRepository,
		todoRepository,
		eventBus,
		notificationMailer,
		logger
	}: {
		settingsFinder: SettingsFinder
		softwareAssignmentRepository: SoftwareAssignmentRepository
		todoRepository: TodoRepository
		eventBus: EventBus
		notificationMailer: NotificationMailer
		logger: Logger
	}) {
		this.settingsFinder = settingsFinder
		this.softwareAssignmentRepository = softwareAssignmentRepository
		this.todoRepository = todoRepository
		this.eventBus = eventBus
		this.notificationMailer = notificationMailer
		this.logger = logger
	}

	async on(event: DomainEvent): Promise<void> {
		const isCreated = event instanceof DeviceCreatedDomainEvent
		const isUpdated = event instanceof DeviceUpdatedDomainEvent
		if (!isCreated && !isUpdated) return

		if (event.suppressSecurityAlert) return

		const alertEnabled = await this.settingsFinder.findAsBoolean({
			key: AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_ALERT_ENABLED,
			fallback: AppSettingDefaults.SECURITY_COMPLIANCE.ANTIVIRUS_ALERT_ENABLED
		})
		if (!alertEnabled) return

		const securityUnidadId = await this.settingsFinder.findAsString({
			key: AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_UNIDAD_ID,
			fallback: AppSettingDefaults.SECURITY_COMPLIANCE.ANTIVIRUS_UNIDAD_ID
		})
		if (!securityUnidadId || !UUID_REGEX.test(securityUnidadId)) return

		let deviceId: string
		let categoryId: string
		let serial: string | null
		let activo: string | null
		let locationId: string | null
		let employeeId: string | null

		if (isCreated) {
			categoryId = event.device.categoryId
			if (!COMPUTER_CATEGORIES.includes(categoryId) || event.device.statusId !== StatusOptions.INUSE) {
				return
			}
			deviceId = event.aggregateId
			serial = event.serial ?? event.device.serial ?? null
			activo = event.activo ?? event.device.activo ?? null
			locationId = event.device.locationId ?? null
			employeeId = event.device.employeeId ?? null
		} else {
			categoryId = event.newEntity.categoryId
			if (
				!COMPUTER_CATEGORIES.includes(categoryId) ||
				event.newEntity.statusId !== StatusOptions.INUSE ||
				event.oldEntity.statusId === StatusOptions.INUSE
			) {
				return
			}
			deviceId = event.aggregateId
			serial = event.serial ?? event.newEntity.serial ?? null
			activo = event.activo ?? event.newEntity.activo ?? null
			locationId = event.newEntity.locationId ?? null
			employeeId = event.newEntity.employeeId ?? null
		}

		const createdBy = event.userId
		if (!createdBy || !UUID_REGEX.test(createdBy)) {
			this.logger.info(
				`CreateAntivirusTaskOnDeviceDeployed: evento ${event.eventName} (${deviceId}) sin userId válido; se omite tarea automática.`
			)
			return
		}

		const targetSoftwareId = await this.settingsFinder.findAsString({
			key: AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_SOFTWARE_ID,
			fallback: AppSettingDefaults.SECURITY_COMPLIANCE.ANTIVIRUS_SOFTWARE_ID
		})

		const alreadyProtected = await this.softwareAssignmentRepository.hasActiveSoftwareForDevice({
			deviceId,
			softwareId: targetSoftwareId && UUID_REGEX.test(targetSoftwareId) ? targetSoftwareId : null,
			softwareType: SoftwareTypeEnum.ANTIVIRUS
		})
		if (alreadyProtected) return

		const existingTask = await this.todoRepository.findOpenTaskByDeviceAndUnidad({
			deviceId,
			unidadId: securityUnidadId,
			titlePrefix: ANTIVIRUS_TASK_TITLE_PREFIX
		})
		if (existingTask) return

		const identifier = serial || activo || deviceId.slice(0, 8)
		const triggerLabel = isCreated ? 'registrado en uso' : 'activado (pasó a En Uso)'
		const title = `${ANTIVIRUS_TASK_TITLE_PREFIX} Instalar antivirus en equipo ${identifier}`
		const description = `El equipo ${identifier} fue ${triggerLabel} sin antivirus activo registrado. Instalar el antivirus corporativo y registrar la asignación correspondiente para cerrar automáticamente esta tarea.`

		const todo = Todo.create({
			title,
			description,
			parentId: null,
			batchId: null,
			status: TaskStatusEnum.PENDING,
			visibility: TaskVisibilityEnum.TEAM,
			priority: TaskPriorityEnum.HIGH,
			dueDate: null,
			unidadId: securityUnidadId,
			createdBy,
			assignedTo: null,
			deviceId,
			locationId,
			employeeId
		})

		await this.todoRepository.save(todo.toPrimitives())
		await this.eventBus.publish(todo.pullDomainEvents())

		const notifyEmail = await this.settingsFinder.findAsString({
			key: AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_NOTIFY_EMAIL,
			fallback: AppSettingDefaults.SECURITY_COMPLIANCE.ANTIVIRUS_NOTIFY_EMAIL
		})
		if (notifyEmail) {
			try {
				await this.notificationMailer.send({
					to: notifyEmail,
					subject: title,
					text: description
				})
			} catch (error) {
				this.logger.error(
					`CreateAntivirusTaskOnDeviceDeployed: falló el envío de correo de alerta (${deviceId}): ${(error as Error).message}`
				)
			}
		}
	}

	subscribedTo(): DomainEventClass[] {
		return [DeviceCreatedDomainEvent, DeviceUpdatedDomainEvent]
	}
}
