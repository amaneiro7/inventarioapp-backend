import { InvalidArgumentError } from '../../Shared/domain/errors/ApiError'
import { GetAllBaseService } from '../../Shared/methods/getAll.abstract'
import { type Criteria } from '../../Shared/domain/criteria/Criteria'
import { type ResponseService } from '../../Shared/domain/ResponseType'
import { type TodoCurrentUser, type TodoDto } from '../domain/entity/Todo.dto'
import { type TodoRepository } from '../domain/repository/TodoRepository'

export class TodoFinderAll extends GetAllBaseService<TodoDto> {
	private readonly todoRepository: TodoRepository

	constructor({ todoRepository }: { todoRepository: TodoRepository }) {
		super()
		this.todoRepository = todoRepository
	}

	async run(criteria: Criteria, currentUser?: TodoCurrentUser): Promise<ResponseService<TodoDto>> {
		if (!currentUser) {
			throw new InvalidArgumentError('El usuario autenticado es requerido para consultar tareas.')
		}
		const { data, total } = await this.todoRepository.searchAll(criteria, currentUser)
		return this.response({
			data,
			total,
			pageSize: criteria.pageSize,
			pageNumber: criteria.pageNumber
		})
	}
}
