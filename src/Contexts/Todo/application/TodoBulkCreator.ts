import { randomUUID } from 'node:crypto'
import { readSheet } from 'read-excel-file/node'
import { sequelize } from '../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { InvalidArgumentError } from '../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../Shared/domain/errors/ForbiddenError'
import { type EventBus } from '../../Shared/domain/event/EventBus'
import { type DeviceDto } from '../../Device/Device/domain/dto/Device.dto'
import { type DeviceRepository } from '../../Device/Device/domain/repository/DeviceRepository'
import { type EmployeeRepository } from '../../employee/Employee/domain/Repository/EmployeeRepository'
import { type UnidadRepository } from '../../employee/Unidad/domain/repository/UnidadRepository'
import { type UserRepository } from '../../User/user/domain/Repository/UserRepository'
import { UserStatusEnum } from '../../User/user/domain/valueObject/UserStatus'
import { UnidadDoesNotExistError } from '../../employee/Unidad/domain/errors/UnidadDoesNotExistError'
import { Todo } from '../domain/entity/Todo'
import {
	MAX_BULK_TODO_ITEMS,
	assertAssigneeInUserScope,
	assertDeviceAllowedForUser,
	assertUnidadInUserScope
} from './TodoScopeValidator'
import {
	type TodoBatchPrimitives,
	type TodoChecklistItemPrimitives,
	type TodoCurrentUser
} from '../domain/entity/Todo.dto'
import { TodoBatchId } from '../domain/valueObject/TodoBatchId'
import { TaskPriorityEnum } from '../domain/valueObject/TaskPriority'
import { TaskStatusEnum } from '../domain/valueObject/TaskStatus'
import { TaskVisibilityEnum } from '../domain/valueObject/TaskVisibility'
import { type TodoRepository } from '../domain/repository/TodoRepository'

export interface BulkTodosFromDevicesInput {
	batchName: string
	batchDescription?: string | null
	titleTemplate: string
	descriptionTemplate?: string
	visibility: TaskVisibilityEnum
	priority?: TaskPriorityEnum
	dueDate?: Date | string | null
	unidadId?: string | null
	assignedTo?: string | null
	deviceIds: string[]
	checklistItems?: string[]
}

export interface BulkTodosFromExcelInput {
	fileBuffer: Buffer
	batchName: string
	batchDescription?: string | null
	defaultVisibility?: TaskVisibilityEnum
	defaultUnidadId?: string | null
	defaultPriority?: TaskPriorityEnum
	defaultDueDate?: Date | string | null
	checklistItems?: string[]
}

function normalizeHeader(value: unknown): string {
	return String(value ?? '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '')
}

function interpolateDeviceTemplate(template: string, device: DeviceDto): string {
	return template
		.replace(/\{\{\s*serial\s*\}\}/gi, device.serial ?? 'S/N')
		.replace(/\{\{\s*activo\s*\}\}/gi, device.activo ?? 'S/A')
		.replace(/\{\{\s*computerName\s*\}\}/gi, device.computer?.computerName ?? device.serial ?? device.id)
		.replace(/\{\{\s*locationName\s*\}\}/gi, device.location?.name ?? 'Sin ubicación')
}

export class TodoBulkCreator {
	private readonly todoRepository: TodoRepository
	private readonly deviceRepository: DeviceRepository
	private readonly userRepository: UserRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly unidadRepository: UnidadRepository
	private readonly eventBus: EventBus

	constructor({
		todoRepository,
		deviceRepository,
		userRepository,
		employeeRepository,
		unidadRepository,
		eventBus
	}: {
		todoRepository: TodoRepository
		deviceRepository: DeviceRepository
		userRepository: UserRepository
		employeeRepository: EmployeeRepository
		unidadRepository: UnidadRepository
		eventBus: EventBus
	}) {
		this.todoRepository = todoRepository
		this.deviceRepository = deviceRepository
		this.userRepository = userRepository
		this.employeeRepository = employeeRepository
		this.unidadRepository = unidadRepository
		this.eventBus = eventBus
	}

	private async validateScopeAndTargets({
		visibility,
		unidadId,
		assignedTo,
		currentUser
	}: {
		visibility: TaskVisibilityEnum
		unidadId: string | null
		assignedTo: string | null
		currentUser: TodoCurrentUser
	}): Promise<void> {
		if (visibility === TaskVisibilityEnum.PRIVATE) {
			throw new InvalidArgumentError('Los lotes masivos deben crearse con visibilidad de equipo o asignada.')
		}
		if (visibility === TaskVisibilityEnum.TEAM && !currentUser.isAdmin && !currentUser.canCreateTeam) {
			throw new ForbiddenError('No tienes permiso para crear lotes de equipo.')
		}
		if (visibility === TaskVisibilityEnum.ASSIGNED && !currentUser.isAdmin && !currentUser.canAssign) {
			throw new ForbiddenError('No tienes permiso para asignar tareas en lote.')
		}
		if (visibility === TaskVisibilityEnum.TEAM && !currentUser.isAdmin && !unidadId) {
			throw new ForbiddenError('Tu usuario no tiene una unidad organizativa asignada para crear lotes de equipo.')
		}
		assertUnidadInUserScope(
			unidadId,
			currentUser,
			'No puedes crear lotes para una unidad fuera de tu alcance jerárquico.'
		)
		if (unidadId) {
			const unit = await this.unidadRepository.findById(unidadId)
			if (!unit) throw new UnidadDoesNotExistError(unidadId)
		}
		if (assignedTo) {
			const user = await this.userRepository.findById(assignedTo)
			if (!user) throw new InvalidArgumentError(`El usuario asignado '${assignedTo}' no existe.`)
			assertAssigneeInUserScope(user, currentUser)
		}
	}

	private buildChecklistForTodo(todoId: string, labels: string[]): TodoChecklistItemPrimitives[] {
		return labels
			.map(l => l.trim())
			.filter(Boolean)
			.map((label, idx) => ({
				id: randomUUID(),
				todoId,
				label,
				isCompleted: false,
				position: idx,
				completedByUserId: null,
				completedAt: null
			}))
	}

	async runFromDevices({
		params,
		currentUser
	}: {
		params: BulkTodosFromDevicesInput
		currentUser: TodoCurrentUser
	}): Promise<{ batchId: string; createdCount: number; todoIds: string[] }> {
		const uniqueDeviceIds = [...new Set(params.deviceIds)]
		if (uniqueDeviceIds.length === 0) {
			throw new InvalidArgumentError('Debe indicar al menos un deviceId para el lote.')
		}
		if (uniqueDeviceIds.length > MAX_BULK_TODO_ITEMS) {
			throw new InvalidArgumentError(
				`Un lote no puede superar los ${MAX_BULK_TODO_ITEMS} dispositivos por operación.`
			)
		}

		const resolvedUnidadId = params.unidadId ?? currentUser.unidadId
		await this.validateScopeAndTargets({
			visibility: params.visibility,
			unidadId: resolvedUnidadId,
			assignedTo: params.assignedTo ?? null,
			currentUser
		})

		const devices = await this.deviceRepository.findByIds(uniqueDeviceIds)
		const deviceMap = new Map(devices.map(d => [d.id, d]))
		const missing = uniqueDeviceIds.filter(id => !deviceMap.has(id))
		if (missing.length > 0) {
			throw new InvalidArgumentError(`Dispositivos no encontrados para el lote: ${missing.join(', ')}`)
		}

		const batchId = TodoBatchId.random().value
		const batch: TodoBatchPrimitives = {
			id: batchId,
			name: params.batchName.trim(),
			description: params.batchDescription ?? null,
			sourceType: 'DEVICES',
			totalTasks: uniqueDeviceIds.length,
			createdBy: currentUser.userId,
			unidadId: resolvedUnidadId
		}

		const entities: Todo[] = []
		const checklists: TodoChecklistItemPrimitives[] = []
		const checklistLabels = params.checklistItems ?? []

		for (const devId of uniqueDeviceIds) {
			const dev = deviceMap.get(devId)!
			assertDeviceAllowedForUser(dev, currentUser)
			const todo = Todo.create({
				title: interpolateDeviceTemplate(params.titleTemplate, dev),
				description: params.descriptionTemplate
					? interpolateDeviceTemplate(params.descriptionTemplate, dev)
					: '',
				parentId: null,
				batchId,
				status: TaskStatusEnum.PENDING,
				visibility: params.visibility,
				priority: params.priority ?? TaskPriorityEnum.MEDIUM,
				dueDate: params.dueDate ? new Date(params.dueDate) : null,
				unidadId: resolvedUnidadId,
				createdBy: currentUser.userId,
				assignedTo: params.assignedTo ?? null,
				deviceId: dev.id,
				locationId: dev.locationId ?? null,
				employeeId: dev.employeeId ?? null
			})
			entities.push(todo)
			checklists.push(...this.buildChecklistForTodo(todo.idValue, checklistLabels))
		}

		await sequelize.transaction(async transaction => {
			await this.todoRepository.saveBatch(batch, transaction)
			await this.todoRepository.saveMany(
				entities.map(e => e.toPrimitives()),
				transaction
			)
			if (checklists.length > 0) {
				await this.todoRepository.addChecklistItemsBulk(checklists, transaction)
			}
		})

		await this.eventBus.publish(entities.flatMap(e => e.pullDomainEvents()))

		return {
			batchId,
			createdCount: entities.length,
			todoIds: entities.map(e => e.idValue)
		}
	}

	async runFromExcel({
		params,
		currentUser
	}: {
		params: BulkTodosFromExcelInput
		currentUser: TodoCurrentUser
	}): Promise<{ batchId: string; createdCount: number; todoIds: string[] }> {
		const rows = await readSheet(params.fileBuffer)
		if (rows.length < 2) {
			throw new InvalidArgumentError('El archivo Excel debe incluir cabecera y al menos una fila de tareas.')
		}
		if (rows.length - 1 > MAX_BULK_TODO_ITEMS) {
			throw new InvalidArgumentError(
				`El archivo Excel no puede superar las ${MAX_BULK_TODO_ITEMS} tareas por lote.`
			)
		}

		const headers = rows[0].map(normalizeHeader)
		const colIndex = (candidates: string[]): number => headers.findIndex(h => candidates.includes(h))

		const idxTitle = colIndex(['titulo', 'title', 'tarea'])
		const idxDesc = colIndex(['descripcion', 'description', 'detalle'])
		const idxSerial = colIndex(['serial'])
		const idxActivo = colIndex(['activo', 'asset'])
		const idxComputerName = colIndex(['computername', 'hostname', 'equipo'])
		const idxPriority = colIndex(['prioridad', 'priority'])
		const idxDueDate = colIndex(['fechalimite', 'duedate', 'fecha'])
		const idxAssignee = colIndex(['responsable', 'asignado', 'username', 'assignedto'])

		if (idxTitle === -1) {
			throw new InvalidArgumentError('El Excel debe incluir la columna obligatoria "titulo" (o "title").')
		}

		const defaultVisibility = params.defaultVisibility ?? TaskVisibilityEnum.TEAM
		const resolvedUnidadId = params.defaultUnidadId ?? currentUser.unidadId
		await this.validateScopeAndTargets({
			visibility: defaultVisibility,
			unidadId: resolvedUnidadId,
			assignedTo: null,
			currentUser
		})

		const batchId = TodoBatchId.random().value
		const entities: Todo[] = []
		const checklists: TodoChecklistItemPrimitives[] = []
		const rowErrors: string[] = []
		const checklistLabels = params.checklistItems ?? []
		const assigneeCache = new Map<
			string,
			{ user: Awaited<ReturnType<UserRepository['searchByEmployeeId']>>; employeeUnidadId: string | null }
		>()

		for (let i = 1; i < rows.length; i++) {
			const row = rows[i]
			const rowNum = i + 1
			const rawTitle = String(row[idxTitle] ?? '').trim()
			if (!rawTitle) {
				rowErrors.push(`Fila ${rowNum}: el título está vacío.`)
				continue
			}

			const rawDesc = idxDesc !== -1 ? String(row[idxDesc] ?? '').trim() : ''
			const rawSerial = idxSerial !== -1 ? String(row[idxSerial] ?? '').trim() : ''
			const rawActivo = idxActivo !== -1 ? String(row[idxActivo] ?? '').trim() : ''
			const rawComputer = idxComputerName !== -1 ? String(row[idxComputerName] ?? '').trim() : ''

			let device: DeviceDto | null = null
			if (rawSerial) {
				device = await this.deviceRepository.searchBySerial(rawSerial)
			} else if (rawActivo) {
				device = await this.deviceRepository.searchByActivo(rawActivo)
			} else if (rawComputer) {
				device = await this.deviceRepository.searchByComputerName(rawComputer)
			}

			if ((rawSerial || rawActivo || rawComputer) && !device) {
				rowErrors.push(
					`Fila ${rowNum}: no se encontró el dispositivo '${rawSerial || rawActivo || rawComputer}'.`
				)
				continue
			}
			if (device) {
				assertDeviceAllowedForUser(device, currentUser)
			}

			let assignedTo: string | null = null
			if (idxAssignee !== -1 && row[idxAssignee]) {
				const rawAssignee = String(row[idxAssignee]).trim().toLowerCase()
				let cached = assigneeCache.get(rawAssignee)
				if (!cached) {
					const emp = rawAssignee.includes('@')
						? await this.employeeRepository.findByEmail(rawAssignee)
						: await this.employeeRepository.findByUserName(rawAssignee)
					const fetchedUser = emp ? await this.userRepository.searchByEmployeeId(emp.id) : null
					cached = { user: fetchedUser, employeeUnidadId: emp?.unidadId ?? null }
					assigneeCache.set(rawAssignee, cached)
				}
				const { user, employeeUnidadId } = cached!
				if (!user || (user.status !== undefined && user.status !== UserStatusEnum.ACTIVE)) {
					rowErrors.push(`Fila ${rowNum}: no se encontró un usuario activo para '${rawAssignee}'.`)
					continue
				}
				assertAssigneeInUserScope(user, currentUser, employeeUnidadId)
				assignedTo = user.id
			}

			const rawPriority =
				idxPriority !== -1 && row[idxPriority]
					? String(row[idxPriority]).trim().toUpperCase()
					: (params.defaultPriority ?? TaskPriorityEnum.MEDIUM)
			const priority = Object.values(TaskPriorityEnum).includes(rawPriority as TaskPriorityEnum)
				? (rawPriority as TaskPriorityEnum)
				: TaskPriorityEnum.MEDIUM

			let dueDate: Date | null = params.defaultDueDate ? new Date(params.defaultDueDate) : null
			if (idxDueDate !== -1 && row[idxDueDate]) {
				const cellVal = row[idxDueDate]
				const parsed = cellVal instanceof Date ? cellVal : new Date(String(cellVal))
				if (Number.isNaN(parsed.getTime())) {
					rowErrors.push(`Fila ${rowNum}: fecha límite inválida.`)
					continue
				}
				dueDate = parsed
			}

			const visibility = assignedTo ? TaskVisibilityEnum.ASSIGNED : defaultVisibility
			if (visibility === TaskVisibilityEnum.ASSIGNED && !currentUser.isAdmin && !currentUser.canAssign) {
				rowErrors.push(`Fila ${rowNum}: no tienes permiso para asignar responsables en el lote.`)
				continue
			}

			const todo = Todo.create({
				title: rawTitle,
				description: rawDesc,
				parentId: null,
				batchId,
				status: TaskStatusEnum.PENDING,
				visibility,
				priority,
				dueDate,
				unidadId: visibility === TaskVisibilityEnum.TEAM ? resolvedUnidadId : resolvedUnidadId,
				createdBy: currentUser.userId,
				assignedTo,
				deviceId: device?.id ?? null,
				locationId: device?.locationId ?? null,
				employeeId: device?.employeeId ?? null
			})
			entities.push(todo)
			checklists.push(...this.buildChecklistForTodo(todo.idValue, checklistLabels))
		}

		if (rowErrors.length > 0) {
			throw new InvalidArgumentError(`Errores en el Excel del lote: ${rowErrors.join(' | ')}`)
		}

		const batch: TodoBatchPrimitives = {
			id: batchId,
			name: params.batchName.trim(),
			description: params.batchDescription ?? null,
			sourceType: 'EXCEL',
			totalTasks: entities.length,
			createdBy: currentUser.userId,
			unidadId: resolvedUnidadId
		}

		await sequelize.transaction(async transaction => {
			await this.todoRepository.saveBatch(batch, transaction)
			await this.todoRepository.saveMany(
				entities.map(e => e.toPrimitives()),
				transaction
			)
			if (checklists.length > 0) {
				await this.todoRepository.addChecklistItemsBulk(checklists, transaction)
			}
		})

		await this.eventBus.publish(entities.flatMap(e => e.pullDomainEvents()))

		return {
			batchId,
			createdCount: entities.length,
			todoIds: entities.map(e => e.idValue)
		}
	}
}
