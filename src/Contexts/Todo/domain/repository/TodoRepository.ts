import { type Transaction } from 'sequelize'
import { type Criteria } from '../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../Shared/domain/ResponseType'
import {
	type TodoBatchPrimitives,
	type TodoChecklistItemPrimitives,
	type TodoCommentPrimitives,
	type TodoCurrentUser,
	type TodoDto,
	type TodoPrimitives
} from '../entity/Todo.dto'

export interface TodoBatchWithStats extends TodoBatchPrimitives {
	completedTasks: number
}

export interface TodoRepository {
	searchAll(criteria: Criteria, currentUser: TodoCurrentUser): Promise<ResponseDB<TodoDto>>
	findById(id: string, requesterUserId?: string): Promise<TodoDto | null>
	findOpenTaskByDeviceAndUnidad(params: {
		deviceId: string
		unidadId: string
		titlePrefix?: string
	}): Promise<TodoPrimitives | null>
	save(payload: TodoPrimitives, transaction?: Transaction): Promise<void>
	saveMany(payloads: TodoPrimitives[], transaction?: Transaction): Promise<void>
	remove(id: string): Promise<void>

	saveBatch(batch: TodoBatchPrimitives, transaction?: Transaction): Promise<void>
	findBatchById(id: string): Promise<TodoBatchWithStats | null>
	findAllBatches(currentUser: TodoCurrentUser): Promise<TodoBatchWithStats[]>

	addChecklistItem(item: TodoChecklistItemPrimitives, transaction?: Transaction): Promise<void>
	addChecklistItemsBulk(items: TodoChecklistItemPrimitives[], transaction?: Transaction): Promise<void>
	findChecklistItemById(itemId: string): Promise<TodoChecklistItemPrimitives | null>
	updateChecklistItem(item: TodoChecklistItemPrimitives): Promise<void>
	removeChecklistItem(itemId: string): Promise<void>

	addComment(comment: TodoCommentPrimitives, ownerUserId?: string): Promise<void>
	findCommentsByTodoId(todoId: string, ownerUserId?: string): Promise<TodoCommentPrimitives[]>
}
