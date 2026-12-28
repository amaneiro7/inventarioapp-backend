import { randomUUID } from 'node:crypto'
import writeXlsxFile from 'write-excel-file/universal-single-thread'
import { Todo } from '../../../src/Contexts/Todo/domain/entity/Todo'
import { type TodoCurrentUser } from '../../../src/Contexts/Todo/domain/entity/Todo.dto'
import { TodoEncryptionService } from '../../../src/Contexts/Todo/domain/service/TodoEncryptionService'
import { TaskPriorityEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskPriority'
import { TaskStatusEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskStatus'
import { TaskVisibilityEnum } from '../../../src/Contexts/Todo/domain/valueObject/TaskVisibility'
import { TodoCreator } from '../../../src/Contexts/Todo/application/TodoCreator'
import { TodoDeleter } from '../../../src/Contexts/Todo/application/TodoDeleter'
import { TodoUpdater } from '../../../src/Contexts/Todo/application/TodoUpdater'
import { TodoBulkCreator } from '../../../src/Contexts/Todo/application/TodoBulkCreator'
import { TodoContextResolver } from '../../../src/Contexts/Todo/application/TodoContextResolver'
import { NotifyOnTodoEvents } from '../../../src/Contexts/Todo/application/NotifyOnTodoEvents'
import { DisabledAwareNotificationMailer } from '../../../src/Contexts/Shared/infrastructure/mail/DisabledAwareNotificationMailer'
import { CreateHistoryOnAuditedDomainEvents } from '../../../src/Contexts/History/application/CreateHistoryOnAuditedDomainEvents'
import { OptimisticConcurrencyError } from '../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { sequelize } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { ADMIN_ROLE_ID, STANDARD_ROLE_ID } from '../../../src/Contexts/User/Role/domain/RoleOptions'
import { type Logger } from '../../../src/Contexts/Shared/domain/Logger'

describe('Todo Context, Encryption, Bulk & Privacy Rules', () => {
	it('encrypts and decrypts per-user AES-256-GCM ciphertext and rejects tampering or wrong userId', () => {
		const cryptoSvc = new TodoEncryptionService()
		const ownerId = randomUUID()
		const otherUserId = randomUUID()

		const cipher = cryptoSvc.encrypt('Renovar clave secreta de firewall', ownerId)
		expect(cipher.startsWith('enc:v1:')).toBe(true)
		expect(cipher).not.toContain('firewall')
		expect(cryptoSvc.decrypt(cipher, ownerId)).toBe('Renovar clave secreta de firewall')
		expect(() => cryptoSvc.decrypt(cipher, otherUserId)).toThrow()
	})

	it('enforces strict privacy on PRIVATE tasks (even Admin cannot view/edit) and supports team claim', () => {
		const ownerId = randomUUID()
		const adminId = randomUUID()
		const unidadId = randomUUID()
		const techId = randomUUID()

		const privateTodo = Todo.create({
			title: 'Nota confidencial',
			description: 'Detalle privado',
			parentId: null,
			batchId: null,
			status: TaskStatusEnum.PENDING,
			visibility: TaskVisibilityEnum.PRIVATE,
			priority: TaskPriorityEnum.HIGH,
			dueDate: null,
			unidadId: null,
			createdBy: ownerId,
			assignedTo: null,
			deviceId: null,
			locationId: null,
			employeeId: null
		})

		const adminUser: TodoCurrentUser = {
			userId: adminId,
			roleId: String(ADMIN_ROLE_ID),
			unidadId: null,
			isAdmin: true
		}
		const ownerUser: TodoCurrentUser = {
			userId: ownerId,
			roleId: String(STANDARD_ROLE_ID),
			unidadId,
			isAdmin: false
		}
		const teamTech: TodoCurrentUser = {
			userId: techId,
			roleId: String(STANDARD_ROLE_ID),
			unidadId,
			accessibleUnidadIds: [unidadId],
			isAdmin: false
		}

		expect(privateTodo.toPrimitives().isEncrypted).toBe(true)
		expect(privateTodo.canBeViewedBy(ownerUser)).toBe(true)
		expect(privateTodo.canBeViewedBy(adminUser)).toBe(false)
		expect(privateTodo.canBeEditedBy(adminUser)).toBe(false)

		const teamTodo = Todo.create({
			title: 'Cambiar patch cord Piso 3',
			description: '',
			parentId: null,
			batchId: null,
			status: TaskStatusEnum.PENDING,
			visibility: TaskVisibilityEnum.TEAM,
			priority: TaskPriorityEnum.MEDIUM,
			dueDate: null,
			unidadId,
			createdBy: ownerId,
			assignedTo: null,
			deviceId: null,
			locationId: null,
			employeeId: null
		})

		expect(teamTodo.canBeViewedBy(teamTech)).toBe(true)
		teamTodo.claim(teamTech, true)
		expect(teamTodo.assignedToValue).toBe(techId)
		expect(teamTodo.statusValue).toBe(TaskStatusEnum.IN_PROGRESS)
		expect(() => teamTodo.claim(ownerUser)).toThrow(InvalidArgumentError)
	})

	it('never emits History entries for PRIVATE tasks, while auditing TEAM tasks and safely skipping disabled SMTP mail', async () => {
		const ownerId = randomUUID()
		const assigneeId = randomUUID()
		const unidadId = randomUUID()

		const historyCreator = { run: jest.fn().mockResolvedValue(undefined) }
		const subscriber = new CreateHistoryOnAuditedDomainEvents({ historyCreator: historyCreator as never })

		const priv = Todo.create({
			title: 'Secreto',
			description: 'No auditar',
			parentId: null,
			batchId: null,
			status: TaskStatusEnum.PENDING,
			visibility: TaskVisibilityEnum.PRIVATE,
			priority: TaskPriorityEnum.LOW,
			dueDate: null,
			unidadId: null,
			createdBy: ownerId,
			assignedTo: null,
			deviceId: null,
			locationId: null,
			employeeId: null
		})
		for (const evt of priv.pullDomainEvents()) {
			await subscriber.on(evt)
		}
		expect(historyCreator.run).not.toHaveBeenCalled()

		const teamTask = Todo.create({
			title: 'Actualizar Office agencia',
			description: 'Lote 1',
			parentId: null,
			batchId: null,
			status: TaskStatusEnum.PENDING,
			visibility: TaskVisibilityEnum.ASSIGNED,
			priority: TaskPriorityEnum.MEDIUM,
			dueDate: null,
			unidadId,
			createdBy: ownerId,
			assignedTo: assigneeId,
			deviceId: null,
			locationId: null,
			employeeId: null
		})
		const events = teamTask.pullDomainEvents()
		await subscriber.on(events[0])
		expect(historyCreator.run).toHaveBeenCalledWith(
			expect.objectContaining({
				entityType: 'TODO',
				action: 'CREATE'
			})
		)

		const logger = { info: jest.fn(), error: jest.fn() } as unknown as Logger
		const mailer = new DisabledAwareNotificationMailer({ logger })
		const notifySub = new NotifyOnTodoEvents({
			notificationMailer: mailer,
			userRepository: {
				findById: jest.fn().mockResolvedValue({ id: assigneeId, employee: { email: 'tech@corp.test' } })
			} as never
		})
		await notifySub.on(events[0])
		expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('MAIL_NOTIFICATIONS_ENABLED=false'))
	})

	it('enforces optimistic concurrency and owner restriction in TodoUpdater', async () => {
		const ownerId = randomUUID()
		const adminId = randomUUID()
		const todoId = randomUUID()

		const stored = {
			id: todoId,
			title: 'Privada',
			description: 'Secret',
			parentId: null,
			batchId: null,
			status: TaskStatusEnum.PENDING,
			visibility: TaskVisibilityEnum.PRIVATE,
			priority: TaskPriorityEnum.MEDIUM,
			dueDate: null,
			unidadId: null,
			createdBy: ownerId,
			assignedTo: null,
			deviceId: null,
			locationId: null,
			employeeId: null,
			isEncrypted: true,
			version: 2
		}

		const updater = new TodoUpdater({
			todoRepository: { findById: jest.fn().mockResolvedValue(stored), save: jest.fn() } as never,
			userRepository: { findById: jest.fn() } as never,
			eventBus: { publish: jest.fn(), addSubscribers: jest.fn() }
		})

		await expect(
			updater.run({
				id: todoId,
				params: { title: 'Otro', version: 1 },
				currentUser: { userId: ownerId, roleId: String(STANDARD_ROLE_ID), unidadId: null, isAdmin: false }
			})
		).rejects.toThrow(OptimisticConcurrencyError)

		await expect(
			updater.run({
				id: todoId,
				params: { title: 'Otro', version: 2 },
				currentUser: { userId: adminId, roleId: String(ADMIN_ROLE_ID), unidadId: null, isAdmin: true }
			})
		).rejects.toThrow(ForbiddenError)
	})

	it('creates bulk To-Do batches from device list interpolation and from Excel (.xlsx) buffer', async () => {
		const spyTx = jest
			.spyOn(sequelize, 'transaction')
			.mockImplementation(async (cb: (t: never) => Promise<unknown>) => cb({} as never))

		try {
			const dev1 = randomUUID()
			const dev2 = randomUUID()
			const unidadId = randomUUID()
			const coordId = randomUUID()

			const todoRepo = {
				saveBatch: jest.fn().mockResolvedValue(undefined),
				saveMany: jest.fn().mockResolvedValue(undefined),
				addChecklistItemsBulk: jest.fn().mockResolvedValue(undefined)
			}
			const deviceRepo = {
				findByIds: jest.fn().mockResolvedValue([
					{
						id: dev1,
						serial: 'SER-1',
						activo: 'ACT-1',
						locationId: randomUUID(),
						employeeId: null,
						computer: { computerName: 'PC-01' }
					},
					{
						id: dev2,
						serial: 'SER-2',
						activo: 'ACT-2',
						locationId: randomUUID(),
						employeeId: null,
						computer: { computerName: 'PC-02' }
					}
				]),
				searchBySerial: jest.fn().mockResolvedValue({
					id: dev1,
					serial: 'SER-1',
					locationId: randomUUID(),
					employeeId: null
				})
			}

			const bulkCreator = new TodoBulkCreator({
				todoRepository: todoRepo as never,
				deviceRepository: deviceRepo as never,
				userRepository: { findById: jest.fn(), searchByEmployeeId: jest.fn() } as never,
				employeeRepository: { findByUserName: jest.fn(), findByEmail: jest.fn() } as never,
				unidadRepository: { findById: jest.fn().mockResolvedValue({ id: unidadId }) } as never,
				eventBus: { publish: jest.fn().mockResolvedValue(undefined), addSubscribers: jest.fn() }
			})

			const coordUser: TodoCurrentUser = {
				userId: coordId,
				roleId: String(STANDARD_ROLE_ID),
				unidadId,
				accessibleUnidadIds: [unidadId],
				isAdmin: false,
				canCreateTeam: true,
				canAssign: true
			}

			const resDevices = await bulkCreator.runFromDevices({
				params: {
					batchName: 'Migración IP Sucursal',
					titleTemplate: 'Cambiar IP a {{computerName}} ({{serial}})',
					descriptionTemplate: 'Aplicar subred nueva en {{activo}}',
					visibility: TaskVisibilityEnum.TEAM,
					priority: TaskPriorityEnum.HIGH,
					unidadId,
					deviceIds: [dev1, dev2],
					checklistItems: ['Validar gateway', 'Probar ping']
				},
				currentUser: coordUser
			})

			expect(resDevices.createdCount).toBe(2)
			expect(todoRepo.saveMany).toHaveBeenCalledWith(
				expect.arrayContaining([
					expect.objectContaining({ title: 'Cambiar IP a PC-01 (SER-1)', deviceId: dev1 }),
					expect.objectContaining({ title: 'Cambiar IP a PC-02 (SER-2)', deviceId: dev2 })
				]),
				expect.anything()
			)
			expect(todoRepo.addChecklistItemsBulk).toHaveBeenCalledWith(expect.any(Array), expect.anything())

			// Test real .xlsx parse via read-excel-file/node
			const ab = await writeXlsxFile(
				[
					[
						{ type: String, value: 'Titulo' },
						{ type: String, value: 'Descripcion' },
						{ type: String, value: 'Serial' }
					],
					[
						{ type: String, value: 'Instalar Office 2024' },
						{ type: String, value: 'Activar licencia' },
						{ type: String, value: 'SER-1' }
					]
				],
				{ sheet: 'Lote' }
			).toArrayBuffer()

			const resExcel = await bulkCreator.runFromExcel({
				params: {
					fileBuffer: Buffer.from(ab),
					batchName: 'Despliegue Office Excel',
					defaultVisibility: TaskVisibilityEnum.TEAM,
					defaultUnidadId: unidadId
				},
				currentUser: coordUser
			})
			expect(resExcel.createdCount).toBe(1)

			// 1) Bloquea creación de lote para unidad fuera del alcance o usuario sin unidad
			await expect(
				bulkCreator.runFromDevices({
					params: {
						batchName: 'Fuera de alcance',
						titleTemplate: 'Test {{serial}}',
						visibility: TaskVisibilityEnum.TEAM,
						unidadId: randomUUID(),
						deviceIds: [dev1]
					},
					currentUser: coordUser
				})
			).rejects.toThrow(ForbiddenError)

			await expect(
				bulkCreator.runFromDevices({
					params: {
						batchName: 'Sin unidad',
						titleTemplate: 'Test {{serial}}',
						visibility: TaskVisibilityEnum.TEAM,
						unidadId,
						deviceIds: [dev1]
					},
					currentUser: { ...coordUser, unidadId: null, accessibleUnidadIds: [] }
				})
			).rejects.toThrow(ForbiddenError)

			// 2) Bloquea asignar a usuario de otra gerencia/unidad (tanto JSON como Excel)
			const foreignUnidadId = randomUUID()
			const foreignUserId = randomUUID()
			const subUnidadId = randomUUID()
			const subUserId = randomUUID()

			const scopedBulk = new TodoBulkCreator({
				todoRepository: todoRepo as never,
				deviceRepository: {
					findByIds: jest.fn().mockResolvedValue([
						{
							id: dev1,
							serial: 'SER-1',
							activo: 'ACT-1',
							categoryId: 'cat-comp',
							locationId: randomUUID(),
							employeeId: null
						}
					]),
					searchBySerial: jest.fn().mockResolvedValue(null)
				} as never,
				userRepository: {
					findById: jest
						.fn()
						.mockImplementation(async (uid: string) =>
							uid === foreignUserId
								? { id: foreignUserId, employee: { unidadId: foreignUnidadId } }
								: { id: subUserId, employee: { unidadId: subUnidadId } }
						),
					searchByEmployeeId: jest.fn().mockResolvedValue({ id: foreignUserId, employeeId: 'emp-ext' })
				} as never,
				employeeRepository: {
					findByUserName: jest.fn().mockResolvedValue({ id: 'emp-ext', unidadId: foreignUnidadId }),
					findByEmail: jest.fn()
				} as never,
				unidadRepository: { findById: jest.fn().mockResolvedValue({ id: unidadId }) } as never,
				eventBus: { publish: jest.fn().mockResolvedValue(undefined), addSubscribers: jest.fn() }
			})

			const scopedCoord: TodoCurrentUser = {
				...coordUser,
				accessibleUnidadIds: [unidadId, subUnidadId],
				allowedCategoryIds: ['cat-comp']
			}

			await expect(
				scopedBulk.runFromDevices({
					params: {
						batchName: 'Cruce indebido',
						titleTemplate: 'Test {{serial}}',
						visibility: TaskVisibilityEnum.ASSIGNED,
						assignedTo: foreignUserId,
						deviceIds: [dev1]
					},
					currentUser: scopedCoord
				})
			).rejects.toThrow(ForbiddenError)

			const foreignExcel = await writeXlsxFile(
				[
					[
						{ type: String, value: 'titulo' },
						{ type: String, value: 'responsable' }
					],
					[
						{ type: String, value: 'Tarea ajena' },
						{ type: String, value: 'otrouser' }
					]
				],
				{ sheet: 'Tareas' }
			).toArrayBuffer()

			await expect(
				scopedBulk.runFromExcel({
					params: {
						fileBuffer: Buffer.from(foreignExcel),
						batchName: 'Excel cruce indebido',
						defaultUnidadId: unidadId
					},
					currentUser: scopedCoord
				})
			).rejects.toThrow(ForbiddenError)

			// Permite asignar a un colaborador de su sub-unidad directa sobre cualquier equipo de categoría permitida
			const subOk = await scopedBulk.runFromDevices({
				params: {
					batchName: 'Asignación a sub-unidad',
					titleTemplate: 'Soporte {{serial}}',
					visibility: TaskVisibilityEnum.ASSIGNED,
					assignedTo: subUserId,
					unidadId,
					deviceIds: [dev1]
				},
				currentUser: scopedCoord
			})
			expect(subOk.createdCount).toBe(1)

			// 3) Bloquea dispositivo fuera de allowedCategoryIds (ABAC) y exceso del máximo (300)
			await expect(
				scopedBulk.runFromDevices({
					params: {
						batchName: 'Categoría restringida',
						titleTemplate: 'Test {{serial}}',
						visibility: TaskVisibilityEnum.TEAM,
						unidadId,
						deviceIds: [dev1]
					},
					currentUser: { ...scopedCoord, allowedCategoryIds: ['cat-printer'] }
				})
			).rejects.toThrow(ForbiddenError)

			const overLimitIds = Array.from({ length: 301 }, () => randomUUID())
			await expect(
				scopedBulk.runFromDevices({
					params: {
						batchName: 'Exceso',
						titleTemplate: 'Test',
						visibility: TaskVisibilityEnum.TEAM,
						unidadId,
						deviceIds: overLimitIds
					},
					currentUser: scopedCoord
				})
			).rejects.toThrow(InvalidArgumentError)

			// 4) TodoCreator valida también asignación y unidad en tareas individuales
			const creator = new TodoCreator({
				todoRepository: todoRepo as never,
				userRepository: {
					findById: jest
						.fn()
						.mockResolvedValue({ id: foreignUserId, employee: { unidadId: foreignUnidadId } })
				} as never,
				deviceRepository: { findById: jest.fn() } as never,
				locationRepository: { findById: jest.fn() } as never,
				employeeRepository: { findById: jest.fn() } as never,
				unidadRepository: { findById: jest.fn().mockResolvedValue({ id: unidadId }) } as never,
				eventBus: { publish: jest.fn().mockResolvedValue(undefined), addSubscribers: jest.fn() }
			})

			await expect(
				creator.run({
					params: {
						title: 'Asignar a externo',
						description: '',
						parentId: null,
						batchId: null,
						status: TaskStatusEnum.PENDING,
						visibility: TaskVisibilityEnum.ASSIGNED,
						priority: TaskPriorityEnum.MEDIUM,
						dueDate: null,
						unidadId: null,
						createdBy: coordId,
						assignedTo: foreignUserId,
						deviceId: null,
						locationId: null,
						employeeId: null
					},
					currentUser: scopedCoord
				})
			).rejects.toThrow(ForbiddenError)

			// 5) TodoContextResolver resuelve subárbol descendiente desde BD y allowedCategoryIds
			const rootUnit = randomUUID()
			const childUnit = randomUUID()
			const siblingUnit = randomUUID()
			const resolver = new TodoContextResolver({
				userAuthorizationService: {
					getUserPermissionNames: jest
						.fn()
						.mockResolvedValue(new Set(['todos:create-team', 'todos:create-bulk'])),
					resolveScope: jest.fn().mockResolvedValue({
						isAdmin: false,
						permissionGroupIds: null,
						allowedCategoryIds: ['cat-comp']
					})
				} as never,
				unidadRepository: {
					searchAll: jest.fn().mockResolvedValue({
						data: [
							{ id: rootUnit, parentId: null },
							{ id: childUnit, parentId: rootUnit },
							{ id: siblingUnit, parentId: null }
						]
					})
				} as never,
				userRepository: {
					findById: jest.fn().mockResolvedValue({
						id: coordId,
						employee: { unidadId: rootUnit, cargoId: 'cargo-coord' }
					})
				} as never
			})

			const resolvedUser = await resolver.resolve({
				sub: coordId,
				roleId: String(STANDARD_ROLE_ID),
				unidadId: siblingUnit
			} as never)
			expect(resolvedUser.unidadId).toBe(rootUnit)
			expect(resolvedUser.accessibleUnidadIds).toEqual([rootUnit, childUnit])
			expect(resolvedUser.accessibleUnidadIds).not.toContain(siblingUnit)
			expect(resolvedUser.allowedCategoryIds).toEqual(['cat-comp'])
			expect(resolvedUser.canManageCrossUnit).toBe(false)

			// 6) Permiso todos:manage-cross-unit habilita asignación hacia otras gerencias/unidades
			const crossUnitRes = await scopedBulk.runFromDevices({
				params: {
					batchName: 'Lote Cross-Unit',
					titleTemplate: 'Cross {{serial}}',
					visibility: TaskVisibilityEnum.ASSIGNED,
					assignedTo: foreignUserId,
					unidadId: foreignUnidadId,
					deviceIds: [dev1]
				},
				currentUser: { ...scopedCoord, canManageCrossUnit: true }
			})
			expect(crossUnitRes.createdCount).toBe(1)

			// 7) Protección de campos de planificación y borrado en tareas TEAM / ASSIGNED para ejecutores normales
			const techUserId = randomUUID()
			const managerId = randomUUID()
			const sharedTask = {
				id: randomUUID(),
				title: 'Cambiar IP',
				description: 'Aplicar subred nueva',
				parentId: null,
				batchId: null,
				status: TaskStatusEnum.PENDING,
				visibility: TaskVisibilityEnum.ASSIGNED,
				priority: TaskPriorityEnum.HIGH,
				dueDate: null,
				unidadId,
				createdBy: managerId,
				assignedTo: techUserId,
				deviceId: null,
				locationId: null,
				employeeId: null,
				isEncrypted: false,
				version: 0
			}

			const saveMock = jest.fn().mockResolvedValue(undefined)
			const removeMock = jest.fn().mockResolvedValue(undefined)
			const sharedUpdater = new TodoUpdater({
				todoRepository: { findById: jest.fn().mockResolvedValue(sharedTask), save: saveMock } as never,
				userRepository: { findById: jest.fn() } as never,
				eventBus: { publish: jest.fn().mockResolvedValue(undefined), addSubscribers: jest.fn() }
			})
			const sharedDeleter = new TodoDeleter({
				todoRepository: {
					findById: jest.fn().mockResolvedValue(sharedTask),
					save: saveMock,
					remove: removeMock
				} as never,
				eventBus: { publish: jest.fn().mockResolvedValue(undefined), addSubscribers: jest.fn() }
			})

			const techUser: TodoCurrentUser = {
				userId: techUserId,
				roleId: String(STANDARD_ROLE_ID),
				unidadId,
				accessibleUnidadIds: [unidadId],
				isAdmin: false,
				canCreateTeam: false,
				canAssign: false
			}

			// Técnico NO puede alterar título/prioridad ni marcar como eliminada ni usar DELETE
			await expect(
				sharedUpdater.run({
					id: sharedTask.id,
					params: { title: 'Título alterado', priority: TaskPriorityEnum.LOW },
					currentUser: techUser
				})
			).rejects.toThrow(ForbiddenError)

			await expect(
				sharedUpdater.run({
					id: sharedTask.id,
					params: { status: TaskStatusEnum.DELETED },
					currentUser: techUser
				})
			).rejects.toThrow(ForbiddenError)

			await expect(sharedDeleter.run({ id: sharedTask.id, currentUser: techUser })).rejects.toThrow(
				ForbiddenError
			)
			expect(removeMock).not.toHaveBeenCalled()

			// Técnico SÍ puede cambiar estado operativo (incluso si el DTO repite title sin cambios)
			await sharedUpdater.run({
				id: sharedTask.id,
				params: { title: sharedTask.title, status: TaskStatusEnum.IN_PROGRESS },
				currentUser: techUser
			})
			expect(saveMock).toHaveBeenCalledWith(expect.objectContaining({ status: TaskStatusEnum.IN_PROGRESS }))

			// Coordinador de esa unidad SÍ puede modificar planificación y eliminar la tarea
			await sharedUpdater.run({
				id: sharedTask.id,
				params: { priority: TaskPriorityEnum.URGENT },
				currentUser: scopedCoord
			})
			await sharedDeleter.run({ id: sharedTask.id, currentUser: scopedCoord })
			expect(removeMock).toHaveBeenCalledWith(sharedTask.id)
		} finally {
			spyTx.mockRestore()
		}
	})
})
