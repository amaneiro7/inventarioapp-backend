import { randomUUID } from 'node:crypto'
import * as http from 'node:http'
import express, { type Express } from 'express'
import passport from 'passport'
import { ExtractJwt, Strategy as JwtStrategy } from 'passport-jwt'
import writeXlsxFile from 'write-excel-file/universal-single-thread'
import { PERMISSIONS } from '../../src/Contexts/Shared/domain/permissions'
import { config } from '../../src/Contexts/Shared/infrastructure/config'
import { generateAccessToken } from '../../src/Contexts/Auth/domain/service/GenerateToken'
import { StrategyOptions } from '../../src/Contexts/Auth/infrastructure/passport/strategy-options'
import { ADMIN_ROLE_ID } from '../../src/Contexts/User/Role/domain/RoleOptions'
import { OptimisticConcurrencyError } from '../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { TaskVisibilityEnum } from '../../src/Contexts/Todo/domain/valueObject/TaskVisibility'
import { type Logger } from '../../src/Contexts/Shared/domain/Logger'
import { errorHandler } from '../../src/apps/Middleware/errorHandler'

const mockAuthorizationService = {
	assertHasPermission: jest.fn(),
	resolveScope: jest.fn()
}
const mockTodoContextResolver = {
	resolve: jest.fn()
}
const mockTodoFinderAll = { run: jest.fn() }
const mockTodoFinder = { run: jest.fn() }
const mockTodoCreator = { run: jest.fn() }
const mockTodoUpdater = { run: jest.fn() }
const mockTodoClaimer = { run: jest.fn() }
const mockTodoDeleter = { run: jest.fn() }
const mockTodoChecklist = { addItem: jest.fn(), updateItem: jest.fn(), removeItem: jest.fn() }
const mockTodoComment = { run: jest.fn() }
const mockTodoBulk = { runFromDevices: jest.fn(), runFromExcel: jest.fn() }
const mockTodoBatchFinder = { list: jest.fn(), findById: jest.fn() }

const mockProfileFinderAll = { run: jest.fn() }
const mockProfileFinder = { run: jest.fn() }
const mockProfileCreator = { run: jest.fn() }
const mockProfileUpdater = { run: jest.fn() }
const mockProfileRemover = { run: jest.fn() }
const mockProfileApplier = { run: jest.fn() }
const mockComplianceChecker = { run: jest.fn() }

const noopController = { run: jest.fn((_req, res) => res.status(200).json({ ok: true })) }

jest.mock('../../src/apps/di/container', () => ({
	container: {
		resolve: jest.fn((name: string) => {
			if (name === 'userAuthorizationService') return mockAuthorizationService
			if (name === 'todoContextResolver') return mockTodoContextResolver
			if (name === 'todoFinderAll') return mockTodoFinderAll
			if (name === 'todoFinder') return mockTodoFinder
			if (name === 'todoCreator') return mockTodoCreator
			if (name === 'todoUpdater') return mockTodoUpdater
			if (name === 'todoClaimer') return mockTodoClaimer
			if (name === 'todoDeleter') return mockTodoDeleter
			if (name === 'todoChecklistManager') return mockTodoChecklist
			if (name === 'todoCommentCreator') return mockTodoComment
			if (name === 'todoBulkCreator') return mockTodoBulk
			if (name === 'todoBatchFinder') return mockTodoBatchFinder
			if (name === 'softwareProfileFinderAll') return mockProfileFinderAll
			if (name === 'softwareProfileFinder') return mockProfileFinder
			if (name === 'softwareProfileCreator') return mockProfileCreator
			if (name === 'softwareProfileUpdater') return mockProfileUpdater
			if (name === 'softwareProfileRemover') return mockProfileRemover
			if (name === 'softwareProfileApplier') return mockProfileApplier
			if (name === 'deviceSoftwareComplianceChecker') return mockComplianceChecker

			if (name === 'todoGetAllController') {
				const { TodoGetAllController } = require('../../src/apps/controllers/todo/todo.get-all.controller')
				return new TodoGetAllController()
			}
			if (name === 'todoGetController') {
				const { TodoGetController } = require('../../src/apps/controllers/todo/todo.get.controller')
				return new TodoGetController()
			}
			if (name === 'todoPostController') {
				const { TodoPostController } = require('../../src/apps/controllers/todo/todo.post.controller')
				return new TodoPostController()
			}
			if (name === 'todoPatchController') {
				const { TodoPatchController } = require('../../src/apps/controllers/todo/todo.patch.controller')
				return new TodoPatchController()
			}
			if (name === 'todoClaimController') {
				const { TodoClaimController } = require('../../src/apps/controllers/todo/todo.claim.controller')
				return new TodoClaimController()
			}
			if (name === 'todoDeleteController') {
				const { TodoDeleteController } = require('../../src/apps/controllers/todo/todo.delete.controller')
				return new TodoDeleteController()
			}
			if (name === 'todoChecklistPostController') {
				const {
					TodoChecklistPostController
				} = require('../../src/apps/controllers/todo/todo-checklist.controller')
				return new TodoChecklistPostController()
			}
			if (name === 'todoChecklistPatchController') {
				const {
					TodoChecklistPatchController
				} = require('../../src/apps/controllers/todo/todo-checklist.controller')
				return new TodoChecklistPatchController()
			}
			if (name === 'todoChecklistDeleteController') {
				const {
					TodoChecklistDeleteController
				} = require('../../src/apps/controllers/todo/todo-checklist.controller')
				return new TodoChecklistDeleteController()
			}
			if (name === 'todoCommentPostController') {
				const {
					TodoCommentPostController
				} = require('../../src/apps/controllers/todo/todo-comment.post.controller')
				return new TodoCommentPostController()
			}
			if (name === 'todoBulkPostController') {
				const { TodoBulkPostController } = require('../../src/apps/controllers/todo/todo-bulk.post.controller')
				return new TodoBulkPostController()
			}
			if (name === 'todoBatchGetAllController') {
				const {
					TodoBatchGetAllController
				} = require('../../src/apps/controllers/todo/todo-batch.get.controller')
				return new TodoBatchGetAllController()
			}
			if (name === 'todoBatchGetController') {
				const { TodoBatchGetController } = require('../../src/apps/controllers/todo/todo-batch.get.controller')
				return new TodoBatchGetController()
			}
			if (name === 'softwareProfileGetAllController') {
				const {
					SoftwareProfileGetAllController
				} = require('../../src/apps/controllers/software/software-profile.get-all.controller')
				return new SoftwareProfileGetAllController()
			}
			if (name === 'softwareProfileGetController') {
				const {
					SoftwareProfileGetController
				} = require('../../src/apps/controllers/software/software-profile.get.controller')
				return new SoftwareProfileGetController()
			}
			if (name === 'softwareProfilePostController') {
				const {
					SoftwareProfilePostController
				} = require('../../src/apps/controllers/software/software-profile.post.controller')
				return new SoftwareProfilePostController()
			}
			if (name === 'softwareProfilePatchController') {
				const {
					SoftwareProfilePatchController
				} = require('../../src/apps/controllers/software/software-profile.patch.controller')
				return new SoftwareProfilePatchController()
			}
			if (name === 'softwareProfileDeleteController') {
				const {
					SoftwareProfileDeleteController
				} = require('../../src/apps/controllers/software/software-profile.delete.controller')
				return new SoftwareProfileDeleteController()
			}
			if (name === 'softwareProfileApplyController') {
				const {
					SoftwareProfileApplyController
				} = require('../../src/apps/controllers/software/software-profile.apply.controller')
				return new SoftwareProfileApplyController()
			}
			if (name === 'deviceSoftwareComplianceGetController') {
				const {
					DeviceSoftwareComplianceGetController
				} = require('../../src/apps/controllers/software/device-software-compliance.get.controller')
				return new DeviceSoftwareComplianceGetController()
			}
			return noopController
		})
	}
}))

describe('Todo & SoftwareProfile HTTP Routes Integration', () => {
	let server: http.Server
	let baseUrl: string
	const userId = randomUUID()

	const mockLogger = {
		info: jest.fn(),
		error: jest.fn(),
		warn: jest.fn(),
		debug: jest.fn()
	} as unknown as Logger

	const makeToken = () =>
		generateAccessToken({
			id: userId,
			employeeId: randomUUID(),
			roleId: String(ADMIN_ROLE_ID),
			employee: { cargoId: 'cargo-1', unidadId: 'unidad-1' },
			passwordChangeAt: new Date('2026-12-01T00:00:00.000Z'),
			passwordNeverExpires: true
		} as never)

	beforeAll(async () => {
		passport.use(
			StrategyOptions.JWTBEARER,
			new JwtStrategy(
				{
					jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
					secretOrKey: config.accessTokenSecret
				},
				(payload, done) => done(null, payload)
			)
		)

		const { register: registerTodoRoute } = require('../../src/apps/routes/todo/todo.route')
		const { register: registerSoftwareRoute } = require('../../src/apps/routes/software/software.route')

		const app: Express = express()
		app.set('query parser', 'extended')
		app.use(express.json())
		app.use(passport.initialize())

		const apiRouter = express.Router()
		await registerTodoRoute(apiRouter)
		await registerSoftwareRoute(apiRouter)
		app.use('/api/v1', apiRouter)
		app.use(errorHandler(mockLogger))

		server = await new Promise<http.Server>(resolve => {
			const s = app.listen(0, () => resolve(s))
		})
		const address = server.address() as { port: number }
		baseUrl = `http://127.0.0.1:${address.port}/api/v1`
	})

	afterAll(async () => {
		if (!server) return
		server.closeAllConnections?.()
		await new Promise<void>(resolve => server.close(() => resolve()))
	})

	beforeEach(() => {
		jest.clearAllMocks()
		mockAuthorizationService.assertHasPermission.mockResolvedValue(undefined)
		mockTodoContextResolver.resolve.mockResolvedValue({
			userId,
			roleId: String(ADMIN_ROLE_ID),
			unidadId: null,
			isAdmin: true
		})
	})

	it('To-Do routes handle create (422/201), claim (200), checklist/comments (201/200), optimistic 409, and bulk JSON + .xlsx upload', async () => {
		const token = makeToken()

		const badTodo = await fetch(`${baseUrl}/todos/`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({ title: 'A' })
		})
		expect(badTodo.status).toBe(422)

		const todoId = randomUUID()
		mockTodoCreator.run.mockResolvedValueOnce({ id: todoId })
		const created = await fetch(`${baseUrl}/todos/`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				title: 'Revisar backup Postgres',
				visibility: TaskVisibilityEnum.PRIVATE,
				checklistItems: ['Verificar tamaño']
			})
		})
		expect(created.status).toBe(201)

		mockTodoUpdater.run.mockRejectedValueOnce(new OptimisticConcurrencyError())
		const conflict = await fetch(`${baseUrl}/todos/${todoId}`, {
			method: 'PATCH',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({ title: 'Nuevo título', version: 0 })
		})
		expect(conflict.status).toBe(409)

		mockTodoClaimer.run.mockResolvedValueOnce(undefined)
		const claimed = await fetch(`${baseUrl}/todos/${todoId}/claim`, {
			method: 'PATCH',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({ startImmediately: true })
		})
		expect(claimed.status).toBe(200)
		expect(mockAuthorizationService.assertHasPermission).toHaveBeenCalledWith(
			expect.any(Object),
			PERMISSIONS.TODOS.CLAIM
		)

		mockTodoChecklist.addItem.mockResolvedValueOnce({ id: randomUUID() })
		const addedCheck = await fetch(`${baseUrl}/todos/${todoId}/checklist`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({ label: 'Probar pg_restore' })
		})
		expect(addedCheck.status).toBe(201)

		mockTodoComment.run.mockResolvedValueOnce({ id: randomUUID() })
		const addedComment = await fetch(`${baseUrl}/todos/${todoId}/comments`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({ body: 'Backup OK' })
		})
		expect(addedComment.status).toBe(201)

		// Bulk JSON
		mockTodoBulk.runFromDevices.mockResolvedValueOnce({ batchId: randomUUID(), createdCount: 2, todoIds: [] })
		const bulkJson = await fetch(`${baseUrl}/todos/bulk`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				batchName: 'Cambio IP Piso 2',
				titleTemplate: 'Cambiar IP a {{serial}}',
				visibility: TaskVisibilityEnum.TEAM,
				deviceIds: [randomUUID(), randomUUID()]
			})
		})
		expect(bulkJson.status).toBe(201)

		// Reject non-xlsx file on multipart /todos/bulk
		const badForm = new FormData()
		badForm.append('batchName', 'Excel inválido')
		badForm.append('file', new Blob(['plain text'], { type: 'text/plain' }), 'tasks.txt')
		const badExcelRes = await fetch(`${baseUrl}/todos/bulk`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}` },
			body: badForm
		})
		expect(badExcelRes.status).toBe(400)

		// Accept valid .xlsx multipart upload
		const xlsxBuf = await writeXlsxFile(
			[[{ type: String, value: 'Titulo' }], [{ type: String, value: 'Tarea 1' }]],
			{
				sheet: 'Sheet1'
			}
		).toArrayBuffer()
		mockTodoBulk.runFromExcel.mockResolvedValueOnce({ batchId: randomUUID(), createdCount: 1, todoIds: [] })
		const okForm = new FormData()
		okForm.append('batchName', 'Lote Excel')
		okForm.append('checklistItems', JSON.stringify(['Paso 1']))
		okForm.append(
			'file',
			new Blob([xlsxBuf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
			'lote.xlsx'
		)
		const okExcelRes = await fetch(`${baseUrl}/todos/bulk`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}` },
			body: okForm
		})
		expect(okExcelRes.status).toBe(201)
		expect(mockTodoBulk.runFromExcel).toHaveBeenCalledWith(
			expect.objectContaining({
				params: expect.objectContaining({
					batchName: 'Lote Excel',
					checklistItems: ['Paso 1']
				})
			})
		)
	})

	it('SoftwareProfile routes validate payload (422), create (201), handle 409, apply to device (200) and report compliance (200)', async () => {
		const token = makeToken()
		const profileId = randomUUID()
		const deviceId = randomUUID()

		const invalidCreate = await fetch(`${baseUrl}/software-profiles/`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({ name: 'Estándar Cajero', items: [] })
		})
		expect(invalidCreate.status).toBe(422)

		mockProfileCreator.run.mockResolvedValueOnce({ id: profileId })
		const created = await fetch(`${baseUrl}/software-profiles/`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({
				name: 'Estándar Cajero',
				cargoIds: [randomUUID()],
				items: [{ softwareId: randomUUID(), isRequired: true }]
			})
		})
		expect(created.status).toBe(201)

		mockProfileUpdater.run.mockRejectedValueOnce(new OptimisticConcurrencyError())
		const patchConflict = await fetch(`${baseUrl}/software-profiles/${profileId}`, {
			method: 'PATCH',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({ name: 'Estándar v2', version: 0 })
		})
		expect(patchConflict.status).toBe(409)

		mockProfileApplier.run.mockResolvedValueOnce({
			deviceId,
			profileIds: [profileId],
			appliedSoftwareIds: [randomUUID()],
			skippedAlreadyAssignedCount: 1
		})
		const applied = await fetch(`${baseUrl}/software-profiles/devices/${deviceId}/apply`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
			body: JSON.stringify({ onlyRequired: true })
		})
		expect(applied.status).toBe(200)

		mockComplianceChecker.run.mockResolvedValueOnce({
			deviceId,
			isCompliant: true,
			missingRequired: [],
			missingOptional: [],
			extraAssigned: []
		})
		const compliance = await fetch(`${baseUrl}/software-profiles/devices/${deviceId}/compliance`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(compliance.status).toBe(200)
	})
})
