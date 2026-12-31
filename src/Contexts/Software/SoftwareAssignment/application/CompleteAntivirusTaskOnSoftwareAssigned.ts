import { type DomainEvent, type DomainEventClass } from '../../../Shared/domain/event/DomainEvent'
import { type DomainEventSubscriber } from '../../../Shared/domain/event/DomainEventSubscriber'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { type SettingsFinder } from '../../../AppSettings/application/SettingsFinder'
import { AppSettingDefaults, AppSettingKeys } from '../../../AppSettings/domain/entity/SettingsKeys'
import { Todo } from '../../../Todo/domain/entity/Todo'
import { type TodoRepository } from '../../../Todo/domain/repository/TodoRepository'
import { TaskStatusEnum } from '../../../Todo/domain/valueObject/TaskStatus'
import { SoftwareTypeEnum } from '../../Software/domain/entity/Software.dto'
import { type SoftwareRepository } from '../../Software/domain/repository/SoftwareRepository'
import { SoftwareAssignedDomainEvent } from '../domain/event/SoftwareAssignmentEvents'
import { ANTIVIRUS_TASK_TITLE_PREFIX } from './CreateAntivirusTaskOnDeviceDeployed'

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/**
 * @class CompleteAntivirusTaskOnSoftwareAssigned
 * @description Automatically completes open `[Antivirus]` TEAM tasks for a device when the target
 * antivirus software (or any active ANTIVIRUS software) is assigned to it.
 */
export class CompleteAntivirusTaskOnSoftwareAssigned implements DomainEventSubscriber<SoftwareAssignedDomainEvent> {
	private readonly settingsFinder: SettingsFinder
	private readonly softwareRepository: SoftwareRepository
	private readonly todoRepository: TodoRepository
	private readonly eventBus: EventBus

	constructor({
		settingsFinder,
		softwareRepository,
		todoRepository,
		eventBus
	}: {
		settingsFinder: SettingsFinder
		softwareRepository: SoftwareRepository
		todoRepository: TodoRepository
		eventBus: EventBus
	}) {
		this.settingsFinder = settingsFinder
		this.softwareRepository = softwareRepository
		this.todoRepository = todoRepository
		this.eventBus = eventBus
	}

	async on(event: DomainEvent): Promise<void> {
		if (!(event instanceof SoftwareAssignedDomainEvent) || !event.deviceId) {
			return
		}

		const securityUnidadId = await this.settingsFinder.findAsString({
			key: AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_UNIDAD_ID,
			fallback: AppSettingDefaults.SECURITY_COMPLIANCE.ANTIVIRUS_UNIDAD_ID
		})
		if (!securityUnidadId || !UUID_REGEX.test(securityUnidadId)) {
			return
		}

		const targetSoftwareId = await this.settingsFinder.findAsString({
			key: AppSettingKeys.SECURITY_COMPLIANCE.ANTIVIRUS_SOFTWARE_ID,
			fallback: AppSettingDefaults.SECURITY_COMPLIANCE.ANTIVIRUS_SOFTWARE_ID
		})

		if (targetSoftwareId && UUID_REGEX.test(targetSoftwareId)) {
			if (event.softwareId !== targetSoftwareId) {
				return
			}
		} else {
			const software = await this.softwareRepository.findById(event.softwareId)
			if (!software || software.softwareType !== SoftwareTypeEnum.ANTIVIRUS) {
				return
			}
		}

		const openTask = await this.todoRepository.findOpenTaskByDeviceAndUnidad({
			deviceId: event.deviceId,
			unidadId: securityUnidadId,
			titlePrefix: ANTIVIRUS_TASK_TITLE_PREFIX
		})
		if (!openTask) {
			return
		}

		const todo = Todo.fromPrimitives(openTask)
		const changes = todo.updateFields({ status: TaskStatusEnum.DONE }, openTask.createdBy)
		if (changes.length === 0) {
			return
		}

		await this.todoRepository.save(todo.toPrimitives())
		await this.eventBus.publish(todo.pullDomainEvents())
	}

	subscribedTo(): DomainEventClass[] {
		return [SoftwareAssignedDomainEvent]
	}
}
