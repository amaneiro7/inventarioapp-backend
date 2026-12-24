import { randomUUID } from 'node:crypto'
import { ForbiddenError } from '../../Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../Shared/domain/errors/ApiError'
import { Todo } from '../domain/entity/Todo'
import { type TodoCommentPrimitives, type TodoCurrentUser } from '../domain/entity/Todo.dto'
import { TodoDoesNotExistError } from '../domain/errors/TodoErrors'
import { TaskVisibilityEnum } from '../domain/valueObject/TaskVisibility'
import { type TodoRepository } from '../domain/repository/TodoRepository'

export class TodoCommentCreator {
	private readonly todoRepository: TodoRepository

	constructor({ todoRepository }: { todoRepository: TodoRepository }) {
		this.todoRepository = todoRepository
	}

	async run({
		todoId,
		body,
		currentUser
	}: {
		todoId: string
		body: string
		currentUser: TodoCurrentUser
	}): Promise<{ id: string }> {
		const existing = await this.todoRepository.findById(todoId, currentUser.userId)
		if (!existing) {
			throw new TodoDoesNotExistError(todoId)
		}

		const entity = Todo.fromPrimitives(existing)
		if (!entity.canBeViewedBy(currentUser)) {
			throw new ForbiddenError('No tienes permiso para comentar en esta tarea.')
		}

		const trimmed = body.trim()
		if (!trimmed) {
			throw new InvalidArgumentError('El comentario no puede estar vacío.')
		}

		const isPrivate = entity.visibilityValue === TaskVisibilityEnum.PRIVATE
		const comment: TodoCommentPrimitives = {
			id: randomUUID(),
			todoId,
			authorUserId: currentUser.userId,
			body: trimmed,
			isEncrypted: isPrivate
		}

		await this.todoRepository.addComment(comment, isPrivate ? entity.createdByValue : undefined)
		return { id: comment.id }
	}
}
