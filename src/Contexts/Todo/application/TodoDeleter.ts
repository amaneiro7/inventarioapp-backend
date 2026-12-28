import { ForbiddenError } from '../../Shared/domain/errors/ForbiddenError'
import { type EventBus } from '../../Shared/domain/event/EventBus'
import { Todo } from '../domain/entity/Todo'
import { type TodoCurrentUser } from '../domain/entity/Todo.dto'
import { TodoDoesNotExistError } from '../domain/errors/TodoErrors'
import { TaskStatusEnum } from '../domain/valueObject/TaskStatus'
import { type TodoRepository } from '../domain/repository/TodoRepository'

export class TodoDeleter {
	private readonly todoRepository: TodoRepository
	private readonly eventBus: EventBus

	constructor({ todoRepository, eventBus }: { todoRepository: TodoRepository; eventBus: EventBus }) {
		this.todoRepository = todoRepository
		this.eventBus = eventBus
	}

	async run({ id, currentUser }: { id: string; currentUser: TodoCurrentUser }): Promise<void> {
		const existing = await this.todoRepository.findById(id, currentUser.userId)
		if (!existing || existing.status === TaskStatusEnum.DELETED) {
			throw new TodoDoesNotExistError(id)
		}

		const entity = Todo.fromPrimitives(existing)
		if (!entity.canBeDeletedBy(currentUser)) {
			throw new ForbiddenError('Solo el creador o coordinador puede eliminar esta tarea.')
		}

		entity.delete()
		await this.todoRepository.save(entity.toPrimitives())
		await this.todoRepository.remove(entity.idValue)
		await this.eventBus.publish(entity.pullDomainEvents())
	}
}
