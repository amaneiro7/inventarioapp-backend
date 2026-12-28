import { ForbiddenError } from '../../Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../Shared/domain/errors/OptimisticConcurrencyError'
import { type EventBus } from '../../Shared/domain/event/EventBus'
import { type UserRepository } from '../../User/user/domain/Repository/UserRepository'
import { Todo } from '../domain/entity/Todo'
import { assertAssigneeInUserScope, assertUnidadInUserScope } from './TodoScopeValidator'
import { type TodoCurrentUser } from '../domain/entity/Todo.dto'
import { TodoDoesNotExistError } from '../domain/errors/TodoErrors'
import { type TaskPriorityEnum } from '../domain/valueObject/TaskPriority'
import { TaskStatusEnum } from '../domain/valueObject/TaskStatus'
import { TaskVisibilityEnum } from '../domain/valueObject/TaskVisibility'
import { type TodoRepository } from '../domain/repository/TodoRepository'

export interface UpdateTodoInput {
	title?: string
	description?: string
	parentId?: string | null
	status?: TaskStatusEnum
	visibility?: TaskVisibilityEnum
	priority?: TaskPriorityEnum
	dueDate?: Date | string | null
	unidadId?: string | null
	assignedTo?: string | null
	deviceId?: string | null
	locationId?: string | null
	employeeId?: string | null
	version?: number
}

export class TodoUpdater {
	private readonly todoRepository: TodoRepository
	private readonly userRepository: UserRepository
	private readonly eventBus: EventBus

	constructor({
		todoRepository,
		userRepository,
		eventBus
	}: {
		todoRepository: TodoRepository
		userRepository: UserRepository
		eventBus: EventBus
	}) {
		this.todoRepository = todoRepository
		this.userRepository = userRepository
		this.eventBus = eventBus
	}

	async run({
		id,
		params,
		currentUser
	}: {
		id: string
		params: UpdateTodoInput
		currentUser: TodoCurrentUser
	}): Promise<void> {
		const existing = await this.todoRepository.findById(id, currentUser.userId)
		if (!existing) {
			throw new TodoDoesNotExistError(id)
		}

		if (params.version !== undefined && Number(params.version) !== (existing.version ?? 0)) {
			throw new OptimisticConcurrencyError()
		}

		const entity = Todo.fromPrimitives(existing)
		if (!entity.canBeEditedBy(currentUser)) {
			throw new ForbiddenError('No tienes permiso para modificar esta tarea.')
		}

		if (params.visibility === TaskVisibilityEnum.PRIVATE && entity.createdByValue !== currentUser.userId) {
			throw new ForbiddenError('Solo el creador de la tarea puede marcarla como privada.')
		}
		if (params.unidadId !== undefined && params.unidadId !== entity.unidadIdValue) {
			assertUnidadInUserScope(
				params.unidadId,
				currentUser,
				'No puedes mover la tarea a una unidad fuera de tu alcance jerárquico.'
			)
		}
		if (params.assignedTo !== undefined && params.assignedTo !== entity.assignedToValue) {
			if (!currentUser.isAdmin && !currentUser.canAssign && params.assignedTo !== currentUser.userId) {
				throw new ForbiddenError('No tienes permiso para reasignar tareas a otros usuarios.')
			}
			if (params.assignedTo) {
				const user = await this.userRepository.findById(params.assignedTo)
				if (!user) throw new InvalidArgumentError(`El usuario asignado '${params.assignedTo}' no existe.`)
				assertAssigneeInUserScope(user, currentUser)
			}
		}

		if (params.parentId) {
			if (params.parentId === id) {
				throw new InvalidArgumentError('Una tarea no puede ser sub-tarea de sí misma.')
			}
			const parent = await this.todoRepository.findById(params.parentId, currentUser.userId)
			if (!parent) throw new TodoDoesNotExistError(params.parentId)
			if (parent.visibility === TaskVisibilityEnum.PRIVATE && parent.createdBy !== currentUser.userId) {
				throw new ForbiddenError('No tienes acceso a la tarea padre indicada.')
			}
		}

		const changes = entity.updateFields(params, currentUser.userId)
		if (!entity.isTaskManager(currentUser)) {
			const restrictedChanges = changes.filter(
				change => change.field !== 'status' || change.newValue === TaskStatusEnum.DELETED
			)
			if (restrictedChanges.length > 0) {
				throw new ForbiddenError(
					'Solo el creador o coordinador de la tarea puede modificar campos de planificación o eliminarla.'
				)
			}
		}

		if (changes.length > 0) {
			await this.todoRepository.save(entity.toPrimitives())
			await this.eventBus.publish(entity.pullDomainEvents())
		}
	}
}
