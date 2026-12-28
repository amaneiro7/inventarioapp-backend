import { type EventBus } from '../../Shared/domain/event/EventBus'
import { Todo } from '../domain/entity/Todo'
import { type TodoCurrentUser } from '../domain/entity/Todo.dto'
import { TodoDoesNotExistError } from '../domain/errors/TodoErrors'
import { type TodoRepository } from '../domain/repository/TodoRepository'

export class TodoClaimer {
	private readonly todoRepository: TodoRepository
	private readonly eventBus: EventBus

	constructor({ todoRepository, eventBus }: { todoRepository: TodoRepository; eventBus: EventBus }) {
		this.todoRepository = todoRepository
		this.eventBus = eventBus
	}

	async run({
		id,
		currentUser,
		startImmediately = true
	}: {
		id: string
		currentUser: TodoCurrentUser
		startImmediately?: boolean
	}): Promise<void> {
		const existing = await this.todoRepository.findById(id, currentUser.userId)
		if (!existing) {
			throw new TodoDoesNotExistError(id)
		}

		const entity = Todo.fromPrimitives(existing)
		entity.claim(currentUser, startImmediately)
		await this.todoRepository.save(entity.toPrimitives())
		await this.eventBus.publish(entity.pullDomainEvents())
	}
}
