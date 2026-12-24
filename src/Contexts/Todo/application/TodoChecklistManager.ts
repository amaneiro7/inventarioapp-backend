import { randomUUID } from 'node:crypto'
import { ForbiddenError } from '../../Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../Shared/domain/errors/ApiError'
import { Todo } from '../domain/entity/Todo'
import { type TodoChecklistItemPrimitives, type TodoCurrentUser } from '../domain/entity/Todo.dto'
import { TodoChecklistItemDoesNotExistError, TodoDoesNotExistError } from '../domain/errors/TodoErrors'
import { type TodoRepository } from '../domain/repository/TodoRepository'

export class TodoChecklistManager {
	private readonly todoRepository: TodoRepository

	constructor({ todoRepository }: { todoRepository: TodoRepository }) {
		this.todoRepository = todoRepository
	}

	private async loadEditableTodo(todoId: string, currentUser: TodoCurrentUser): Promise<Todo> {
		const existing = await this.todoRepository.findById(todoId, currentUser.userId)
		if (!existing) {
			throw new TodoDoesNotExistError(todoId)
		}
		const entity = Todo.fromPrimitives(existing)
		if (!entity.canBeEditedBy(currentUser)) {
			throw new ForbiddenError('No tienes permiso para modificar el checklist de esta tarea.')
		}
		return entity
	}

	async addItem({
		todoId,
		label,
		position = 0,
		currentUser
	}: {
		todoId: string
		label: string
		position?: number
		currentUser: TodoCurrentUser
	}): Promise<{ id: string }> {
		await this.loadEditableTodo(todoId, currentUser)
		const trimmed = label.trim()
		if (!trimmed) {
			throw new InvalidArgumentError('El texto del ítem de checklist es requerido.')
		}

		const item: TodoChecklistItemPrimitives = {
			id: randomUUID(),
			todoId,
			label: trimmed,
			isCompleted: false,
			position,
			completedByUserId: null,
			completedAt: null
		}
		await this.todoRepository.addChecklistItem(item)
		return { id: item.id }
	}

	async updateItem({
		todoId,
		itemId,
		isCompleted,
		label,
		currentUser
	}: {
		todoId: string
		itemId: string
		isCompleted?: boolean
		label?: string
		currentUser: TodoCurrentUser
	}): Promise<void> {
		await this.loadEditableTodo(todoId, currentUser)
		const item = await this.todoRepository.findChecklistItemById(itemId)
		if (!item || item.todoId !== todoId) {
			throw new TodoChecklistItemDoesNotExistError(itemId)
		}

		const nextCompleted = isCompleted !== undefined ? isCompleted : item.isCompleted
		const nextLabel = label !== undefined ? label.trim() : item.label
		if (!nextLabel) {
			throw new InvalidArgumentError('El texto del ítem de checklist no puede quedar vacío.')
		}

		await this.todoRepository.updateChecklistItem({
			...item,
			label: nextLabel,
			isCompleted: nextCompleted,
			completedByUserId: nextCompleted ? (item.completedByUserId ?? currentUser.userId) : null,
			completedAt: nextCompleted ? (item.completedAt ?? new Date()) : null
		})
	}

	async removeItem({
		todoId,
		itemId,
		currentUser
	}: {
		todoId: string
		itemId: string
		currentUser: TodoCurrentUser
	}): Promise<void> {
		await this.loadEditableTodo(todoId, currentUser)
		const item = await this.todoRepository.findChecklistItemById(itemId)
		if (!item || item.todoId !== todoId) {
			throw new TodoChecklistItemDoesNotExistError(itemId)
		}
		await this.todoRepository.removeChecklistItem(itemId)
	}
}
