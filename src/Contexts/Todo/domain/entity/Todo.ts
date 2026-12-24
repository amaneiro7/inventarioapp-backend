import { AggregateRoot } from '../../../Shared/domain/AggregateRoot'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { UserId } from '../../../User/user/domain/valueObject/UserId'
import { UnidadId } from '../../../employee/Unidad/domain/valueObject/UnidadId'
import { DeviceId } from '../../../Device/Device/domain/valueObject/DeviceId'
import { LocationId } from '../../../Location/Location/domain/valueObject/LocationId'
import { EmployeeId } from '../../../employee/Employee/domain/valueObject/EmployeeId'
import { TodoId } from '../valueObject/TodoId'
import { TodoBatchId } from '../valueObject/TodoBatchId'
import { TodoTitle } from '../valueObject/TodoTitle'
import { TodoDescription } from '../valueObject/TodoDescription'
import { TaskStatus, TaskStatusEnum } from '../valueObject/TaskStatus'
import { TaskVisibility, TaskVisibilityEnum } from '../valueObject/TaskVisibility'
import { TaskPriority, TaskPriorityEnum } from '../valueObject/TaskPriority'
import {
	TodoClaimedDomainEvent,
	TodoCreatedDomainEvent,
	TodoDeletedDomainEvent,
	TodoUpdatedDomainEvent,
	type TodoFieldChange
} from '../event/TodoEvents'
import { type TodoCurrentUser, type TodoParams, type TodoPrimitives } from './Todo.dto'

/**
 * @class Todo
 * @description Aggregate Root for TI operational & private encrypted To-Do tasks.
 */
export class Todo extends AggregateRoot {
	constructor(
		private readonly id: TodoId,
		private title: TodoTitle,
		private description: TodoDescription,
		private parentId: TodoId | null,
		private batchId: TodoBatchId | null,
		private status: TaskStatus,
		private visibility: TaskVisibility,
		private priority: TaskPriority,
		private dueDate: Date | null,
		private unidadId: UnidadId | null,
		private readonly createdBy: UserId,
		private assignedTo: UserId | null,
		private deviceId: DeviceId | null,
		private locationId: LocationId | null,
		private employeeId: EmployeeId | null,
		private isEncrypted: boolean,
		private version: number
	) {
		super()
		this.validate()
	}

	private validate(): void {
		if (this.visibility.value === TaskVisibilityEnum.PRIVATE) {
			// Privada no puede tener destinatario distinto al dueño ni exponerse por unidad
			this.assignedTo = null
			this.unidadId = null
			this.isEncrypted = true
		} else {
			this.isEncrypted = false
		}

		if (this.visibility.value === TaskVisibilityEnum.TEAM && !this.unidadId) {
			throw new InvalidArgumentError('Una tarea de equipo debe tener una unidad organizativa asociada.')
		}

		if (this.visibility.value === TaskVisibilityEnum.ASSIGNED && !this.assignedTo) {
			throw new InvalidArgumentError('Una tarea asignada debe tener un usuario responsable.')
		}

		if (this.parentId && this.parentId.value === this.id.value) {
			throw new InvalidArgumentError('Una tarea no puede ser su propio elemento padre.')
		}
	}

	static create(params: Omit<TodoParams, 'checklistItems'>): Todo {
		const id = TodoId.random()
		const visibility = new TaskVisibility(params.visibility ?? TaskVisibilityEnum.PRIVATE)
		const isPrivate = visibility.value === TaskVisibilityEnum.PRIVATE

		const todo = new Todo(
			id,
			new TodoTitle(params.title),
			new TodoDescription(params.description ?? ''),
			params.parentId ? new TodoId(params.parentId) : null,
			params.batchId ? new TodoBatchId(params.batchId) : null,
			new TaskStatus(params.status ?? TaskStatusEnum.PENDING),
			visibility,
			new TaskPriority(params.priority ?? TaskPriorityEnum.MEDIUM),
			params.dueDate ? new Date(params.dueDate) : null,
			params.unidadId ? new UnidadId(params.unidadId) : null,
			new UserId(params.createdBy),
			params.assignedTo ? new UserId(params.assignedTo) : null,
			params.deviceId ? new DeviceId(params.deviceId) : null,
			params.locationId ? new LocationId(params.locationId) : null,
			params.employeeId ? new EmployeeId(params.employeeId) : null,
			isPrivate,
			0
		)

		todo.record(
			new TodoCreatedDomainEvent({
				aggregateId: todo.id.value,
				visibility: todo.visibility.value,
				status: todo.status.value,
				priority: todo.priority.value,
				unidadId: todo.unidadId?.value ?? null,
				createdBy: todo.createdBy.value,
				assignedTo: todo.assignedTo?.value ?? null,
				deviceId: todo.deviceId?.value ?? null,
				batchId: todo.batchId?.value ?? null,
				isPrivate,
				title: isPrivate ? undefined : todo.title.value
			})
		)

		return todo
	}

	/**
	 * Rehydrates an aggregate from persistence. Note: caller must pass decrypted title/description when `isEncrypted` is true.
	 */
	static fromPrimitives(primitives: TodoPrimitives): Todo {
		return new Todo(
			new TodoId(primitives.id),
			new TodoTitle(primitives.title),
			new TodoDescription(primitives.description),
			primitives.parentId ? new TodoId(primitives.parentId) : null,
			primitives.batchId ? new TodoBatchId(primitives.batchId) : null,
			new TaskStatus(primitives.status),
			new TaskVisibility(primitives.visibility),
			new TaskPriority(primitives.priority ?? TaskPriorityEnum.MEDIUM),
			primitives.dueDate ? new Date(primitives.dueDate) : null,
			primitives.unidadId ? new UnidadId(primitives.unidadId) : null,
			new UserId(primitives.createdBy),
			primitives.assignedTo ? new UserId(primitives.assignedTo) : null,
			primitives.deviceId ? new DeviceId(primitives.deviceId) : null,
			primitives.locationId ? new LocationId(primitives.locationId) : null,
			primitives.employeeId ? new EmployeeId(primitives.employeeId) : null,
			primitives.isEncrypted,
			primitives.version ?? 0
		)
	}

	toPrimitives(): TodoPrimitives {
		return {
			id: this.id.value,
			title: this.title.value,
			description: this.description.value,
			parentId: this.parentId?.value ?? null,
			batchId: this.batchId?.value ?? null,
			status: this.status.value,
			visibility: this.visibility.value,
			priority: this.priority.value,
			dueDate: this.dueDate,
			unidadId: this.unidadId?.value ?? null,
			createdBy: this.createdBy.value,
			assignedTo: this.assignedTo?.value ?? null,
			deviceId: this.deviceId?.value ?? null,
			locationId: this.locationId?.value ?? null,
			employeeId: this.employeeId?.value ?? null,
			isEncrypted: this.isEncrypted,
			version: this.version
		}
	}

	get idValue(): string {
		return this.id.value
	}
	get titleValue(): string {
		return this.title.value
	}
	get descriptionValue(): string {
		return this.description.value
	}
	get statusValue(): TaskStatusEnum {
		return this.status.value
	}
	get visibilityValue(): TaskVisibilityEnum {
		return this.visibility.value
	}
	get priorityValue(): TaskPriorityEnum {
		return this.priority.value
	}
	get dueDateValue(): Date | null {
		return this.dueDate
	}
	get unidadIdValue(): string | null {
		return this.unidadId?.value ?? null
	}
	get createdByValue(): string {
		return this.createdBy.value
	}
	get assignedToValue(): string | null {
		return this.assignedTo?.value ?? null
	}
	get parentIdValue(): string | null {
		return this.parentId?.value ?? null
	}
	get deviceIdValue(): string | null {
		return this.deviceId?.value ?? null
	}
	get locationIdValue(): string | null {
		return this.locationId?.value ?? null
	}
	get employeeIdValue(): string | null {
		return this.employeeId?.value ?? null
	}
	get isPrivate(): boolean {
		return this.visibility.value === TaskVisibilityEnum.PRIVATE
	}
	get versionValue(): number {
		return this.version
	}

	private isInUserUnidadScope(user: TodoCurrentUser): boolean {
		if (!this.unidadId) return false
		if (user.accessibleUnidadIds && user.accessibleUnidadIds.length > 0) {
			return user.accessibleUnidadIds.includes(this.unidadId.value)
		}
		return Boolean(user.unidadId && this.unidadId.value === user.unidadId)
	}

	/**
	 * Strict visibility rule: PRIVATE tasks are visible ONLY to their creator (never admin/coordinator).
	 */
	canBeViewedBy(user: TodoCurrentUser): boolean {
		if (this.visibility.value === TaskVisibilityEnum.PRIVATE) {
			return this.createdBy.value === user.userId
		}
		if (user.isAdmin) return true
		if (this.createdBy.value === user.userId) return true
		if (this.assignedTo?.value === user.userId) return true
		if (this.visibility.value === TaskVisibilityEnum.TEAM && this.isInUserUnidadScope(user)) {
			return true
		}
		if (
			this.visibility.value === TaskVisibilityEnum.ASSIGNED &&
			(user.canCreateTeam || user.canAssign) &&
			this.isInUserUnidadScope(user)
		) {
			return true
		}
		return false
	}

	canBeEditedBy(user: TodoCurrentUser): boolean {
		if (this.visibility.value === TaskVisibilityEnum.PRIVATE) {
			return this.createdBy.value === user.userId
		}
		return this.canBeViewedBy(user)
	}

	/**
	 * Managers of a task: creator, admin, or coordinators (with assign/create-team in scope or cross-unit).
	 * Only managers may delete a shared/assigned task or alter governance fields (title, priority, dueDate, visibility, unidadId, etc.).
	 */
	isTaskManager(user: TodoCurrentUser): boolean {
		if (this.visibility.value === TaskVisibilityEnum.PRIVATE) {
			return this.createdBy.value === user.userId
		}
		if (user.isAdmin) return true
		if (this.createdBy.value === user.userId) return true
		if (user.canAssign || user.canCreateTeam) {
			return Boolean(user.canManageCrossUnit) || this.isInUserUnidadScope(user)
		}
		return false
	}

	canBeDeletedBy(user: TodoCurrentUser): boolean {
		return this.isTaskManager(user)
	}

	claim(user: TodoCurrentUser, startImmediately = true): void {
		if (this.status.value === TaskStatusEnum.DELETED) {
			throw new InvalidArgumentError('No se puede tomar una tarea eliminada.')
		}
		if (this.visibility.value !== TaskVisibilityEnum.TEAM) {
			throw new InvalidArgumentError('Solo las tareas abiertas del equipo pueden auto-asignarse.')
		}
		if (this.assignedTo) {
			throw new InvalidArgumentError('Esta tarea ya tiene un responsable asignado.')
		}
		if (!user.isAdmin && !this.isInUserUnidadScope(user)) {
			throw new ForbiddenError('No tienes acceso a las tareas de esta unidad organizativa.')
		}

		this.assignedTo = new UserId(user.userId)
		if (startImmediately && this.status.value === TaskStatusEnum.PENDING) {
			this.status = new TaskStatus(TaskStatusEnum.IN_PROGRESS)
		}

		this.record(
			new TodoClaimedDomainEvent({
				aggregateId: this.id.value,
				claimedBy: user.userId,
				unidadId: this.unidadId?.value ?? null,
				status: this.status.value
			})
		)
	}

	updateFields(
		params: Partial<{
			title: string
			description: string
			parentId: string | null
			status: TaskStatusEnum
			visibility: TaskVisibilityEnum
			priority: TaskPriorityEnum
			dueDate: Date | string | null
			unidadId: string | null
			assignedTo: string | null
			deviceId: string | null
			locationId: string | null
			employeeId: string | null
		}>,
		updatedById: string
	): TodoFieldChange[] {
		if (this.status.value === TaskStatusEnum.DELETED) {
			throw new InvalidArgumentError('No se puede modificar una tarea eliminada.')
		}

		const changes: TodoFieldChange[] = []
		const recordChange = (field: string, oldValue: unknown, newValue: unknown) => {
			if (oldValue !== newValue) {
				changes.push({ field, oldValue, newValue })
			}
		}

		if (params.title !== undefined && params.title.trim() !== this.title.value) {
			recordChange('title', this.title.value, params.title.trim())
			this.title = new TodoTitle(params.title)
		}
		if (params.description !== undefined && params.description.trim() !== this.description.value) {
			recordChange('description', this.description.value, params.description.trim())
			this.description = new TodoDescription(params.description)
		}
		if (params.status !== undefined && params.status !== this.status.value) {
			recordChange('status', this.status.value, params.status)
			this.status = new TaskStatus(params.status)
		}
		if (params.priority !== undefined && params.priority !== this.priority.value) {
			recordChange('priority', this.priority.value, params.priority)
			this.priority = new TaskPriority(params.priority)
		}
		if (params.dueDate !== undefined) {
			const nextDue = params.dueDate ? new Date(params.dueDate) : null
			const prevIso = this.dueDate ? this.dueDate.toISOString() : null
			const nextIso = nextDue ? nextDue.toISOString() : null
			if (prevIso !== nextIso) {
				recordChange('dueDate', prevIso, nextIso)
				this.dueDate = nextDue
			}
		}
		if (params.visibility !== undefined && params.visibility !== this.visibility.value) {
			recordChange('visibility', this.visibility.value, params.visibility)
			this.visibility = new TaskVisibility(params.visibility)
		}
		if (params.unidadId !== undefined && params.unidadId !== this.unidadIdValue) {
			recordChange('unidadId', this.unidadIdValue, params.unidadId)
			this.unidadId = params.unidadId ? new UnidadId(params.unidadId) : null
		}
		if (params.assignedTo !== undefined && params.assignedTo !== this.assignedToValue) {
			recordChange('assignedTo', this.assignedToValue, params.assignedTo)
			this.assignedTo = params.assignedTo ? new UserId(params.assignedTo) : null
		}
		if (params.parentId !== undefined && params.parentId !== this.parentIdValue) {
			recordChange('parentId', this.parentIdValue, params.parentId)
			this.parentId = params.parentId ? new TodoId(params.parentId) : null
		}
		if (params.deviceId !== undefined && params.deviceId !== this.deviceIdValue) {
			recordChange('deviceId', this.deviceIdValue, params.deviceId)
			this.deviceId = params.deviceId ? new DeviceId(params.deviceId) : null
		}
		if (params.locationId !== undefined && params.locationId !== this.locationIdValue) {
			recordChange('locationId', this.locationIdValue, params.locationId)
			this.locationId = params.locationId ? new LocationId(params.locationId) : null
		}
		if (params.employeeId !== undefined && params.employeeId !== this.employeeIdValue) {
			recordChange('employeeId', this.employeeIdValue, params.employeeId)
			this.employeeId = params.employeeId ? new EmployeeId(params.employeeId) : null
		}

		this.validate()

		if (changes.length > 0) {
			this.record(
				new TodoUpdatedDomainEvent({
					aggregateId: this.id.value,
					updatedById,
					isPrivate: this.isPrivate,
					changes
				})
			)
		}

		return changes
	}

	delete(): void {
		this.status = new TaskStatus(TaskStatusEnum.DELETED)
		this.record(
			new TodoDeletedDomainEvent({
				aggregateId: this.id.value,
				createdBy: this.createdBy.value,
				isPrivate: this.isPrivate
			})
		)
	}
}
