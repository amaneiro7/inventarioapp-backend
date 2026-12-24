import { ForbiddenError } from '../../Shared/domain/errors/ForbiddenError'
import { type TodoCurrentUser } from '../domain/entity/Todo.dto'
import { TodoBatchDoesNotExistError } from '../domain/errors/TodoErrors'
import { type TodoBatchWithStats, type TodoRepository } from '../domain/repository/TodoRepository'

export class TodoBatchFinder {
	private readonly todoRepository: TodoRepository

	constructor({ todoRepository }: { todoRepository: TodoRepository }) {
		this.todoRepository = todoRepository
	}

	async list(currentUser: TodoCurrentUser): Promise<TodoBatchWithStats[]> {
		return this.todoRepository.findAllBatches(currentUser)
	}

	async findById({ id, currentUser }: { id: string; currentUser: TodoCurrentUser }): Promise<TodoBatchWithStats> {
		const batch = await this.todoRepository.findBatchById(id)
		if (!batch) {
			throw new TodoBatchDoesNotExistError(id)
		}

		if (
			!currentUser.isAdmin &&
			batch.createdBy !== currentUser.userId &&
			!(
				batch.unidadId &&
				(currentUser.accessibleUnidadIds?.includes(batch.unidadId) || batch.unidadId === currentUser.unidadId)
			)
		) {
			throw new ForbiddenError('No tienes permiso para visualizar este lote de tareas.')
		}

		return batch
	}
}
