import { asValue, createContainer } from 'awilix'
import { randomUUID } from 'node:crypto'
import * as http from 'node:http'
import express, { type Express } from 'express'
import passport from 'passport'
import { Strategy as JwtStrategy, ExtractJwt } from 'passport-jwt'
import { HealthCheckService } from '../../../src/Contexts/Shared/application/HealthCheckService'
import { OptimisticConcurrencyError } from '../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { config } from '../../../src/Contexts/Shared/infrastructure/config'
import { generateAccessToken } from '../../../src/Contexts/Auth/domain/service/GenerateToken'
import { ADMIN_ROLE_ID, STANDARD_ROLE_ID } from '../../../src/Contexts/User/Role/domain/RoleOptions'
import { PERMISSIONS } from '../../../src/Contexts/Shared/domain/permissions'
import { StrategyOptions } from '../../../src/Contexts/Auth/infrastructure/passport/strategy-options'
import { errorHandler } from '../../../src/apps/Middleware/errorHandler'
import { type Logger } from '../../../src/Contexts/Shared/domain/Logger'

const mockHealthService = { run: jest.fn() }
const mockGetUserPermissions = { run: jest.fn() }
const mockAuthorizationService = {
	assertHasPermission: jest.fn(),
	resolveScope: jest.fn()
}
const mockEmployeeUpdater = { run: jest.fn() }
const mockLocationUpdater = { run: jest.fn() }
const mockAccessPolicyUpdater = { run: jest.fn() }
const mockHistoryDashboard = { run: jest.fn() }
const noopController = { run: jest.fn((_req, res) => res.status(200).json({ ok: true })) }

jest.mock('p-limit', () => ({
	__esModule: true,
	default:
		() =>
		<T>(fn: () => Promise<T> | T) =>
			fn()
}))

jest.mock('../../../src/apps/di/container', () => ({
	container: {
		resolve: jest.fn((name: string) => {
			if (name === 'healthCheckService') return mockHealthService
			if (name === 'getUserPermissions') return mockGetUserPermissions
			if (name === 'userAuthorizationService') return mockAuthorizationService
			if (name === 'employeeUpdater') return mockEmployeeUpdater
			if (name === 'locationUpdater') return mockLocationUpdater
			if (name === 'accessPolicyUpdater') return mockAccessPolicyUpdater
			if (name === 'historyDashboard') return mockHistoryDashboard

			// Resolver real para controllers de rutas montadas en la prueba
			if (name === 'healthGetController') {
				const { HealthGetController } = require('../../../src/apps/controllers/shared/health.get.controller')
				return new HealthGetController()
			}
			if (name === 'authMePermissionsController') {
				const {
					AuthMePermissionsController
				} = require('../../../src/apps/controllers/auth/auth.me.permissions.controller')
				return new AuthMePermissionsController()
			}
			if (name === 'employeePatchController') {
				const {
					EmployeePatchController
				} = require('../../../src/apps/controllers/employee/employee.patch.controller')
				return new EmployeePatchController()
			}
			if (name === 'locationPatchController') {
				const {
					LocationPatchController
				} = require('../../../src/apps/controllers/location/location.patch.controller')
				return new LocationPatchController()
			}
			if (name === 'accessPolicyPatchController') {
				const {
					AccessPolicyPatchController
				} = require('../../../src/apps/controllers/access-control/access-policy.patch.controller')
				return new AccessPolicyPatchController()
			}
			if (name === 'historyDashboardGetController') {
				const {
					HistoryDashboardGetController
				} = require('../../../src/apps/controllers/history/history-dashboard.controller')
				return new HistoryDashboardGetController()
			}
			return noopController
		})
	}
}))

describe('HealthCheckService & HTTP Route Integration Tests', () => {
	describe('HealthCheckService unit states', () => {
		it('should resolve healthCheckService cleanly from a strict Awilix PROXY container without probes registered', () => {
			const { SharedDependencies, register } = jest.requireActual('../../../src/apps/di/shared.di') as {
				SharedDependencies: Record<string, string>
				register: (c: ReturnType<typeof createContainer>) => void
			}
			const strictContainer = createContainer({ injectionMode: 'PROXY', strict: true })
			register(strictContainer)
			// Reemplazar dependencias de red pesadas con mocks livianos en el contenedor real
			strictContainer.register({
				[SharedDependencies.CacheRepository]: asValue({ ping: jest.fn().mockResolvedValue(true) }),
				[SharedDependencies.RabbitMqConnection]: asValue({ isConnected: jest.fn().mockReturnValue(true) }),
				[SharedDependencies.Logger]: asValue({
					info: jest.fn(),
					error: jest.fn(),
					warn: jest.fn(),
					debug: jest.fn()
				})
			})
			const resolved = strictContainer.resolve(SharedDependencies.HealthCheckService)
			expect(resolved).toBeInstanceOf(HealthCheckService)
		})

		it('should return ok (200) when all probes succeed, degraded (200) when redis/mongo fail, and error (503) when postgres fails', async () => {
			const okService = new HealthCheckService(
				{},
				{
					checkPostgres: async () => true,
					checkRedis: async () => true,
					checkRabbitMq: () => true,
					checkMongo: async () => 'up'
				}
			)
			const okResult = await okService.run()
			expect(okResult.httpStatus).toBe(200)
			expect(okResult.report.status).toBe('ok')
			expect(okResult.report.services).toEqual({
				postgres: 'up',
				redis: 'up',
				rabbitmq: 'up',
				mongo: 'up'
			})

			const degradedService = new HealthCheckService(
				{},
				{
					checkPostgres: async () => true,
					checkRedis: async () => false,
					checkRabbitMq: () => true,
					checkMongo: async () => 'disabled'
				}
			)
			const degradedResult = await degradedService.run()
			expect(degradedResult.httpStatus).toBe(200)
			expect(degradedResult.report.status).toBe('degraded')

			const errorService = new HealthCheckService(
				{},
				{
					checkPostgres: async () => false,
					checkRedis: async () => true,
					checkRabbitMq: () => true,
					checkMongo: async () => 'up'
				}
			)
			const errorResult = await errorService.run()
			expect(errorResult.httpStatus).toBe(503)
			expect(errorResult.report.status).toBe('error')
		})
	})

	describe('Express HTTP routes (middleware + validator + authz + errorHandler)', () => {
		let server: http.Server
		let baseUrl: string

		const mockLogger = {
			info: jest.fn(),
			error: jest.fn(),
			warn: jest.fn(),
			debug: jest.fn()
		} as unknown as Logger

		const makeBearerToken = (roleId: number) =>
			generateAccessToken({
				id: randomUUID(),
				employeeId: randomUUID(),
				roleId: String(roleId),
				employee: {
					cargoId: 'cargo-1',
					unidadId: 'unidad-1'
				},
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

			const { register: registerHealthRoute } = require('../../../src/apps/routes/shared/health.route')
			const { register: registerAuthRoute } = require('../../../src/apps/routes/auth/auth.route')
			const { register: registerEmployeeRoute } = require('../../../src/apps/routes/employee/employee.route')
			const { register: registerLocationRoute } = require('../../../src/apps/routes/location/location.route')
			const {
				register: registerAccessControlRoute
			} = require('../../../src/apps/routes/access-control/access-control.route')
			const { register: registerHistoryRoute } = require('../../../src/apps/routes/history/history.route')

			const app: Express = express()
			app.set('query parser', 'extended')
			app.use(express.json())
			app.use(passport.initialize())

			const apiRouter = express.Router()
			await registerHealthRoute(apiRouter)
			await registerAuthRoute(apiRouter)
			await registerEmployeeRoute(apiRouter)
			await registerLocationRoute(apiRouter)
			await registerAccessControlRoute(apiRouter)
			await registerHistoryRoute(apiRouter)
			app.use('/api/v1', apiRouter)
			app.use(errorHandler(mockLogger))

			server = await new Promise<http.Server>(resolve => {
				const s = app.listen(0, () => resolve(s))
			})
			const address = server.address() as { port: number }
			baseUrl = `http://127.0.0.1:${address.port}/api/v1`
		})

		afterAll(async () => {
			server.closeAllConnections?.()
			await new Promise<void>(resolve => server.close(() => resolve()))
		})

		beforeEach(() => {
			jest.clearAllMocks()
			mockAuthorizationService.assertHasPermission.mockResolvedValue(undefined)
			mockAuthorizationService.resolveScope.mockResolvedValue({
				isAdmin: false,
				permissionGroupIds: ['g1'],
				allowedCategoryIds: ['3']
			})
			mockGetUserPermissions.run.mockResolvedValue([PERMISSIONS.DEVICES.READ_LIST])
		})

		it('GET /api/v1/health should return 200 and 503 depending on HealthCheckService', async () => {
			mockHealthService.run.mockResolvedValueOnce({
				httpStatus: 200,
				report: {
					status: 'ok',
					timestamp: '2026-12-22T00:00:00.000Z',
					uptimeSeconds: 10,
					services: { postgres: 'up', redis: 'up', rabbitmq: 'up', mongo: 'up' }
				}
			})

			const okRes = await fetch(`${baseUrl}/health`)
			expect(okRes.status).toBe(200)
			const okBody = (await okRes.json()) as { status: string }
			expect(okBody.status).toBe('ok')

			mockHealthService.run.mockResolvedValueOnce({
				httpStatus: 503,
				report: {
					status: 'error',
					timestamp: '2026-12-22T00:00:00.000Z',
					uptimeSeconds: 10,
					services: { postgres: 'down', redis: 'up', rabbitmq: 'up', mongo: 'disabled' }
				}
			})
			const errRes = await fetch(`${baseUrl}/health`)
			expect(errRes.status).toBe(503)
		})

		it('GET /api/v1/auth/me/permissions should return 401 without JWT and 200 with permissions + allowedCategoryIds', async () => {
			const unauthRes = await fetch(`${baseUrl}/auth/me/permissions`)
			expect(unauthRes.status).toBe(401)

			const token = makeBearerToken(STANDARD_ROLE_ID)
			const res = await fetch(`${baseUrl}/auth/me/permissions`, {
				headers: { Authorization: `Bearer ${token}` }
			})
			expect(res.status).toBe(200)
			const body = (await res.json()) as {
				permissions: string[]
				allowedCategoryIds: string[] | null
				userType: string
			}
			expect(body).toEqual({
				permissions: [PERMISSIONS.DEVICES.READ_LIST],
				allowedCategoryIds: ['3'],
				userType: 'STAFF'
			})
		})

		it('PATCH /employees/:id, /locations/:id and /access-policies/:id should enforce validator (422), authz (403) and concurrency (409)', async () => {
			const token = makeBearerToken(ADMIN_ROLE_ID)
			const id = randomUUID()

			// 422 validation error (invalid version = -1)
			const invalidVersionRes = await fetch(`${baseUrl}/employees/${id}`, {
				method: 'PATCH',
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ name: 'Ana', version: -1 })
			})
			expect(invalidVersionRes.status).toBe(422)

			// 409 optimistic concurrency mapped through errorHandler
			mockEmployeeUpdater.run.mockRejectedValueOnce(new OptimisticConcurrencyError())
			const empConflictRes = await fetch(`${baseUrl}/employees/${id}`, {
				method: 'PATCH',
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ name: 'Ana', version: 1 })
			})
			expect(empConflictRes.status).toBe(409)

			mockLocationUpdater.run.mockRejectedValueOnce(new OptimisticConcurrencyError())
			const locConflictRes = await fetch(`${baseUrl}/locations/${id}`, {
				method: 'PATCH',
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ name: 'Sede 2', version: 1 })
			})
			expect(locConflictRes.status).toBe(409)

			mockAccessPolicyUpdater.run.mockRejectedValueOnce(new OptimisticConcurrencyError())
			const policyConflictRes = await fetch(`${baseUrl}/access-policies/${id}`, {
				method: 'PATCH',
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ name: 'Politica 2', version: 1 })
			})
			expect(policyConflictRes.status).toBe(409)

			// 403 permission error
			mockAuthorizationService.assertHasPermission.mockRejectedValueOnce(new ForbiddenError('Sin permiso'))
			const forbiddenRes = await fetch(`${baseUrl}/employees/${id}`, {
				method: 'PATCH',
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ name: 'Ana', version: 1 })
			})
			expect(forbiddenRes.status).toBe(403)
		})

		it('GET /api/v1/histories/dashboard should pass authenticated user to HistoryDashboard', async () => {
			const token = makeBearerToken(STANDARD_ROLE_ID)
			mockHistoryDashboard.run.mockResolvedValueOnce({
				lastThreeMonths: [{ name: 'diciembre', Laptops: 2 }]
			})

			const res = await fetch(`${baseUrl}/histories/dashboard/`, {
				headers: { Authorization: `Bearer ${token}` }
			})
			expect(res.status).toBe(200)
			expect(mockHistoryDashboard.run).toHaveBeenCalledWith(
				expect.objectContaining({ roleId: String(STANDARD_ROLE_ID) })
			)
		})
	})
})
