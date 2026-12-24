import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type TodoId } from '../valueObject/TodoId'
import { type TodoBatchId } from '../valueObject/TodoBatchId'
import { type TodoTitle } from '../valueObject/TodoTitle'
import { type TodoDescription } from '../valueObject/TodoDescription'
import { type TaskStatusEnum } from '../valueObject/TaskStatus'
import { type TaskVisibilityEnum } from '../valueObject/TaskVisibility'
import { type TaskPriorityEnum } from '../valueObject/TaskPriority'
import { type UserId } from '../../../User/user/domain/valueObject/UserId'
import { type UnidadId } from '../../../employee/Unidad/domain/valueObject/UnidadId'
import { type DeviceId } from '../../../Device/Device/domain/valueObject/DeviceId'
import { type LocationId } from '../../../Location/Location/domain/valueObject/LocationId'
import { type EmployeeId } from '../../../employee/Employee/domain/valueObject/EmployeeId'

export interface TodoCurrentUser {
	userId: string
	roleId: string
	unidadId: string | null
	accessibleUnidadIds?: string[]
	allowedCategoryIds?: string[] | null
	isAdmin: boolean
	canCreateTeam?: boolean
	canAssign?: boolean
	canManageCrossUnit?: boolean
}

export type TodoBatchSourceType = 'DEVICES' | 'EXCEL' | 'MANUAL'

export interface TodoBatchPrimitives {
	id: Primitives<TodoBatchId>
	name: string
	description: string | null
	sourceType: TodoBatchSourceType
	totalTasks: number
	createdBy: Primitives<UserId>
	unidadId: Primitives<UnidadId> | null
	createdAt?: Date
	updatedAt?: Date
}

export interface TodoChecklistItemPrimitives {
	id: string
	todoId: Primitives<TodoId>
	label: string
	isCompleted: boolean
	position: number
	completedByUserId: Primitives<UserId> | null
	completedAt: Date | null
	createdAt?: Date
	updatedAt?: Date
}

export interface TodoCommentPrimitives {
	id: string
	todoId: Primitives<TodoId>
	authorUserId: Primitives<UserId>
	body: string
	isEncrypted: boolean
	createdAt?: Date
	updatedAt?: Date
}

export interface TodoPrimitives {
	id: Primitives<TodoId>
	title: Primitives<TodoTitle>
	description: Primitives<TodoDescription>
	parentId: Primitives<TodoId> | null
	batchId: Primitives<TodoBatchId> | null
	status: TaskStatusEnum
	visibility: TaskVisibilityEnum
	priority: TaskPriorityEnum
	dueDate: Date | null
	unidadId: Primitives<UnidadId> | null
	createdBy: Primitives<UserId>
	assignedTo: Primitives<UserId> | null
	deviceId: Primitives<DeviceId> | null
	locationId: Primitives<LocationId> | null
	employeeId: Primitives<EmployeeId> | null
	isEncrypted: boolean
	version: number
	createdAt?: Date
	updatedAt?: Date
	deletedAt?: Date | null
}

export type TodoParams = Omit<
	TodoPrimitives,
	'id' | 'isEncrypted' | 'version' | 'createdAt' | 'updatedAt' | 'deletedAt'
> & {
	checklistItems?: string[]
}

export interface TodoUserSummary {
	id: string
	employee?: {
		id: string
		name: string | null
		lastName: string | null
		userName: string
		email: string | null
	}
}

export type TodoDto = TodoPrimitives & {
	creator?: TodoUserSummary
	assignedUser?: TodoUserSummary | null
	unidad?: { id: string; name: string } | null
	device?: { id: string; serial: string | null; activo: string | null; categoryId: string } | null
	location?: { id: string; name: string } | null
	employee?: { id: string; name: string | null; lastName: string | null; userName: string } | null
	batch?: TodoBatchPrimitives | null
	checklistItems?: TodoChecklistItemPrimitives[]
	comments?: TodoCommentPrimitives[]
	subtasks?: TodoDto[]
}
