import { ForbiddenError } from '../../Shared/domain/errors/ForbiddenError'
import { Todo } from '../domain/entity/Todo'
import { type TodoCurrentUser, type TodoDto } from '../domain/entity/Todo.dto'
import { TodoDoesNotExistError } from '../domain/errors/TodoErrors'
import { TaskStatusEnum } from '../domain/valueObject/TaskStatus'
import { type TodoRepository } from '../domain/repository/TodoRepository'

export class TodoFinder {
	private readonly todoRepository: TodoRepository

	constructor({ todoRepository }: { todoRepository: TodoRepository }) {
		this.todoRepository = todoRepository
	}

	async run({ id, currentUser }: { id: string; currentUser: TodoCurrentUser }): Promise<TodoDto> {
		const dto = await this.todoRepository.findById(id, currentUser.userId)
		if (!dto || dto.status === TaskStatusEnum.DELETED) {
			throw new TodoDoesNotExistError(id)
		}

		const entity = Todo.fromPrimitives(dto)
		if (!entity.canBeViewedBy(currentUser)) {
			throw new ForbiddenError('No tienes permiso para visualizar esta tarea.')
		}

		return dto
	}
}
