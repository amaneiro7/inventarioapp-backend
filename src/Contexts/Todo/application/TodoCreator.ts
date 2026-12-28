import { randomUUID } from 'node:crypto'
import { sequelize } from '../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { ForbiddenError } from '../../Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../Shared/domain/errors/ApiError'
import { type EventBus } from '../../Shared/domain/event/EventBus'
import { type UserRepository } from '../../User/user/domain/Repository/UserRepository'
import { type DeviceRepository } from '../../Device/Device/domain/repository/DeviceRepository'
import { type LocationRepository } from '../../Location/Location/domain/repository/LocationRepository'
import { type EmployeeRepository } from '../../employee/Employee/domain/Repository/EmployeeRepository'
import { type UnidadRepository } from '../../employee/Unidad/domain/repository/UnidadRepository'
import { DeviceDoesNotExistError } from '../../Device/Device/domain/errors/DeviceDoesNotExistError'
import { LocationDoesNotExistError } from '../../Location/Location/domain/errors/LocationDoesNotExistError'
import { EmployeeDoesNotExistError } from '../../employee/Employee/domain/Errors/EmployeeDoesNotExistError'
import { UnidadDoesNotExistError } from '../../employee/Unidad/domain/errors/UnidadDoesNotExistError'
import { Todo } from '../domain/entity/Todo'
import { assertAssigneeInUserScope, assertDeviceAllowedForUser, assertUnidadInUserScope } from './TodoScopeValidator'
import { type TodoChecklistItemPrimitives, type TodoCurrentUser, type TodoParams } from '../domain/entity/Todo.dto'
import { TodoDoesNotExistError } from '../domain/errors/TodoErrors'
import { TaskVisibilityEnum } from '../domain/valueObject/TaskVisibility'
import { type TodoRepository } from '../domain/repository/TodoRepository'

export class TodoCreator {
	private readonly todoRepository: TodoRepository
	private readonly userRepository: UserRepository
	private readonly deviceRepository: DeviceRepository
	private readonly locationRepository: LocationRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly unidadRepository: UnidadRepository
	private readonly eventBus: EventBus

	constructor({
		todoRepository,
		userRepository,
		deviceRepository,
		locationRepository,
		employeeRepository,
		unidadRepository,
		eventBus
	}: {
		todoRepository: TodoRepository
		userRepository: UserRepository
		deviceRepository: DeviceRepository
		locationRepository: LocationRepository
		employeeRepository: EmployeeRepository
		unidadRepository: UnidadRepository
		eventBus: EventBus
	}) {
		this.todoRepository = todoRepository
		this.userRepository = userRepository
		this.deviceRepository = deviceRepository
		this.locationRepository = locationRepository
		this.employeeRepository = employeeRepository
		this.unidadRepository = unidadRepository
		this.eventBus = eventBus
	}

	async run({ params, currentUser }: { params: TodoParams; currentUser: TodoCurrentUser }): Promise<{ id: string }> {
		const visibility = params.visibility ?? TaskVisibilityEnum.PRIVATE
		const resolvedUnidadId =
			visibility === TaskVisibilityEnum.TEAM
				? (params.unidadId ?? currentUser.unidadId)
				: (params.unidadId ?? null)

		if (visibility === TaskVisibilityEnum.TEAM && !currentUser.isAdmin && !currentUser.canCreateTeam) {
			throw new ForbiddenError('No tienes permiso para crear tareas de equipo.')
		}
		if (visibility === TaskVisibilityEnum.ASSIGNED && !currentUser.isAdmin && !currentUser.canAssign) {
			throw new ForbiddenError('No tienes permiso para asignar tareas a otros usuarios.')
		}

		if (visibility === TaskVisibilityEnum.TEAM && !currentUser.isAdmin && !resolvedUnidadId) {
			throw new ForbiddenError(
				'Tu usuario no tiene una unidad organizativa asignada para crear tareas de equipo.'
			)
		}
		assertUnidadInUserScope(
			resolvedUnidadId,
			currentUser,
			'No puedes crear tareas para una unidad fuera de tu alcance jerárquico.'
		)

		const checks: Promise<void>[] = []
		if (params.parentId) {
			checks.push(
				this.todoRepository.findById(params.parentId, currentUser.userId).then(parent => {
					if (!parent) throw new TodoDoesNotExistError(params.parentId!)
					if (parent.visibility === TaskVisibilityEnum.PRIVATE && parent.createdBy !== currentUser.userId) {
						throw new ForbiddenError('No tienes acceso a la tarea padre.')
					}
				})
			)
		}
		if (params.assignedTo) {
			checks.push(
				this.userRepository.findById(params.assignedTo).then(user => {
					if (!user) throw new InvalidArgumentError(`El usuario asignado '${params.assignedTo}' no existe.`)
					assertAssigneeInUserScope(user, currentUser)
				})
			)
		}
		if (resolvedUnidadId) {
			checks.push(
				this.unidadRepository.findById(resolvedUnidadId).then(unit => {
					if (!unit) throw new UnidadDoesNotExistError(resolvedUnidadId)
				})
			)
		}
		if (params.deviceId) {
			checks.push(
				this.deviceRepository.findById(params.deviceId).then(dev => {
					if (!dev) throw new DeviceDoesNotExistError(params.deviceId!)
					assertDeviceAllowedForUser(dev, currentUser)
				})
			)
		}
		if (params.locationId) {
			checks.push(
				this.locationRepository.findById(params.locationId).then(loc => {
					if (!loc) throw new LocationDoesNotExistError(params.locationId!)
				})
			)
		}
		if (params.employeeId) {
			checks.push(
				this.employeeRepository.findById(params.employeeId).then(emp => {
					if (!emp) throw new EmployeeDoesNotExistError({ id: params.employeeId! })
				})
			)
		}
		await Promise.all(checks)

		const { checklistItems = [], ...todoInput } = params
		const todo = Todo.create({
			...todoInput,
			visibility,
			unidadId: resolvedUnidadId,
			createdBy: currentUser.userId
		})

		const checklistRecords: TodoChecklistItemPrimitives[] = checklistItems
			.map(label => label.trim())
			.filter(Boolean)
			.map((label, idx) => ({
				id: randomUUID(),
				todoId: todo.idValue,
				label,
				isCompleted: false,
				position: idx,
				completedByUserId: null,
				completedAt: null
			}))

		await sequelize.transaction(async transaction => {
			await this.todoRepository.save(todo.toPrimitives(), transaction)
			if (checklistRecords.length > 0) {
				await this.todoRepository.addChecklistItemsBulk(checklistRecords, transaction)
			}
		})

		await this.eventBus.publish(todo.pullDomainEvents())
		return { id: todo.idValue }
	}
}
