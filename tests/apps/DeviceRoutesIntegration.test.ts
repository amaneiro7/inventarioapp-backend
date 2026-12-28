import { randomUUID } from 'node:crypto'
import * as http from 'node:http'
import express, { type Express } from 'express'
import passport from 'passport'
import { ExtractJwt, Strategy as JwtStrategy } from 'passport-jwt'
import { PERMISSIONS } from '../../src/Contexts/Shared/domain/permissions'
import { config } from '../../src/Contexts/Shared/infrastructure/config'
import { generateAccessToken } from '../../src/Contexts/Auth/domain/service/GenerateToken'
import { StrategyOptions } from '../../src/Contexts/Auth/infrastructure/passport/strategy-options'
import { ADMIN_ROLE_ID, STANDARD_ROLE_ID } from '../../src/Contexts/User/Role/domain/RoleOptions'
import { DeviceDoesNotExistError } from '../../src/Contexts/Device/Device/domain/errors/DeviceDoesNotExistError'
import { ForbiddenError } from '../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { OptimisticConcurrencyError } from '../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { type Logger } from '../../src/Contexts/Shared/domain/Logger'
import { errorHandler } from '../../src/apps/Middleware/errorHandler'

const mockAuthorizationService = {
	assertHasPermission: jest.fn(),
	resolveScope: jest.fn()
}
const mockDeviceSearchByCriteria = { run: jest.fn() }
const mockDeviceFinder = { run: jest.fn() }
const mockDeviceCreator = { run: jest.fn() }
const mockDeviceUpdater = { run: jest.fn() }
const mockDeviceRemover = { run: jest.fn() }
const mockDeviceUptimeFinder = { run: jest.fn() }
const mockDeviceUptimeDashboard = { run: jest.fn() }
const noopController = { run: jest.fn((_req, res) => res.status(200).json({ ok: true })) }

jest.mock('p-limit', () => ({
	__esModule: true,
	default:
		() =>
		<T>(fn: () => Promise<T> | T) =>
			fn()
}))

jest.mock('../../src/apps/di/container', () => ({
	container: {
		resolve: jest.fn((name: string) => {
			if (name === 'userAuthorizationService') return mockAuthorizationService
			if (name === 'deviceSearchByCriteria') return mockDeviceSearchByCriteria
			if (name === 'deviceFinder') return mockDeviceFinder
			if (name === 'deviceCreator') return mockDeviceCreator
			if (name === 'deviceUpdater') return mockDeviceUpdater
			if (name === 'deviceRemover') return mockDeviceRemover
			if (name === 'deviceMonitoringUptimeFinder') return mockDeviceUptimeFinder
			if (name === 'deviceMonitoringUptimeDashboard') return mockDeviceUptimeDashboard

			if (name === 'deviceGetByCriteria') {
				const {
					DeviceSearchByCriteriaController
				} = require('../../src/apps/controllers/device/device.search-by-criteria.controller')
				return new DeviceSearchByCriteriaController()
			}
			if (name === 'deviceGetController') {
				const { DeviceGetController } = require('../../src/apps/controllers/device/device.get.controller')
				return new DeviceGetController()
			}
			if (name === 'devicePostController') {
				const { DevicePostController } = require('../../src/apps/controllers/device/device.post.controller')
				return new DevicePostController()
			}
			if (name === 'devicePatchController') {
				const { DevicePatchController } = require('../../src/apps/controllers/device/device.patch.controller')
				return new DevicePatchController()
			}
			if (name === 'deviceDeleteController') {
				const { DeviceDeleteController } = require('../../src/apps/controllers/device/device.delete.controller')
				return new DeviceDeleteController()
			}
			if (name === 'deviceMonitoringUptimeGetController') {
				const {
					DeviceMonitoringUptimeGetController
				} = require('../../src/apps/controllers/device/device-monitoring-uptime.controller')
				return new DeviceMonitoringUptimeGetController()
			}
			if (name === 'deviceMonitoringUptimeDashboardGetController') {
				const {
					DeviceMonitoringUptimeDashboardGetController
				} = require('../../src/apps/controllers/device/device-monitoring-uptime-dashboard.controller')
				return new DeviceMonitoringUptimeDashboardGetController()
			}
			return noopController
		})
	}
}))

describe('Device HTTP Routes Integration', () => {
	let server: http.Server
	let baseUrl: string

	const mockLogger = {
		info: jest.fn(),
		error: jest.fn(),
		warn: jest.fn(),
		debug: jest.fn()
	} as unknown as Logger

	const makeToken = (roleId: number) =>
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

		const { register: registerDeviceRoute } = require('../../src/apps/routes/device/device.route')

		const app: Express = express()
		app.set('query parser', 'extended')
		app.use(express.json())
		app.use(passport.initialize())

		const apiRouter = express.Router()
		await registerDeviceRoute(apiRouter)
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
	})

	it('GET /api/v1/devices/ enforces auth (401), permissions (403) and parses criteria (200)', async () => {
		const unauth = await fetch(`${baseUrl}/devices/`)
		expect(unauth.status).toBe(401)

		const stdToken = makeToken(STANDARD_ROLE_ID)
		mockAuthorizationService.assertHasPermission.mockRejectedValueOnce(new ForbiddenError('Sin permiso'))
		const forbidden = await fetch(`${baseUrl}/devices/`, {
			headers: { Authorization: `Bearer ${stdToken}` }
		})
		expect(forbidden.status).toBe(403)

		mockDeviceSearchByCriteria.run.mockResolvedValueOnce({
			data: [{ id: 'dev-1', categoryId: '3' }],
			info: { page: 1, total: 1 }
		})
		const ok = await fetch(
			`${baseUrl}/devices/?filters[0][field]=categoryId&filters[0][operator]==&filters[0][value]=3`,
			{
				headers: { Authorization: `Bearer ${stdToken}` }
			}
		)
		expect(ok.status).toBe(200)
		expect(mockAuthorizationService.assertHasPermission).toHaveBeenCalledWith(
			expect.any(Object),
			PERMISSIONS.DEVICES.READ_LIST
		)
		expect(mockDeviceSearchByCriteria.run).toHaveBeenCalledTimes(1)
		const passedCriteria = mockDeviceSearchByCriteria.run.mock.calls[0]?.[0]
		expect(passedCriteria.filters.value).toHaveLength(1)
		expect(passedCriteria.filters.value[0].field.value).toBe('categoryId')
		expect(passedCriteria.filters.value[0].value.value).toBe('3')
	})

	it('GET /api/v1/devices/:id validates UUID (422), maps not-found (404) and returns device (200)', async () => {
		const token = makeToken(STANDARD_ROLE_ID)

		const badUuid = await fetch(`${baseUrl}/devices/not-a-uuid`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(badUuid.status).toBe(422)

		const id = randomUUID()
		mockDeviceFinder.run.mockRejectedValueOnce(new DeviceDoesNotExistError(id))
		const notFound = await fetch(`${baseUrl}/devices/${id}`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(notFound.status).toBe(404)

		mockDeviceFinder.run.mockResolvedValueOnce({ id, serial: 'SN-100', version: 2 })
		const ok = await fetch(`${baseUrl}/devices/${id}`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(ok.status).toBe(200)
		const body = (await ok.json()) as { id: string; version: number }
		expect(body).toEqual({ id, serial: 'SN-100', version: 2 })
	})

	it('POST /api/v1/devices/ validates body (422) and passes payload + user on create (201)', async () => {
		const token = makeToken(ADMIN_ROLE_ID)

		const invalidBody = await fetch(`${baseUrl}/devices/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				statusId: '',
				categoryId: '1',
				brandId: 'invalid-uuid',
				modelId: randomUUID()
			})
		})
		expect(invalidBody.status).toBe(422)

		const payload = {
			statusId: '1',
			categoryId: '2',
			brandId: randomUUID(),
			modelId: randomUUID(),
			serial: 'ABC-999',
			peripheralIds: [randomUUID()]
		}
		mockDeviceCreator.run.mockResolvedValueOnce(undefined)

		const created = await fetch(`${baseUrl}/devices/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify(payload)
		})
		expect(created.status).toBe(201)
		expect(mockDeviceCreator.run).toHaveBeenCalledWith({
			params: payload,
			user: expect.objectContaining({ roleId: String(ADMIN_ROLE_ID) })
		})
	})

	it('PATCH /api/v1/devices/:id enforces validation (422), immutable prohibition (403), concurrency (409) and update (200)', async () => {
		const token = makeToken(STANDARD_ROLE_ID)
		const id = randomUUID()

		const badVersion = await fetch(`${baseUrl}/devices/${id}`, {
			method: 'PATCH',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ version: -5 })
		})
		expect(badVersion.status).toBe(422)

		mockDeviceUpdater.run.mockRejectedValueOnce(new ForbiddenError('Campos inmutables restringidos'))
		const immutableErr = await fetch(`${baseUrl}/devices/${id}`, {
			method: 'PATCH',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ serial: 'NEW-SN', version: 1 })
		})
		expect(immutableErr.status).toBe(403)

		mockDeviceUpdater.run.mockRejectedValueOnce(new OptimisticConcurrencyError())
		const conflict = await fetch(`${baseUrl}/devices/${id}`, {
			method: 'PATCH',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ observation: 'cambio', version: 1 })
		})
		expect(conflict.status).toBe(409)

		mockDeviceUpdater.run.mockResolvedValueOnce(undefined)
		const updated = await fetch(`${baseUrl}/devices/${id}`, {
			method: 'PATCH',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ observation: 'ok', version: 2 })
		})
		expect(updated.status).toBe(200)
	})

	it('DELETE /api/v1/devices/:id validates UUID (422) and deletes device (200)', async () => {
		const token = makeToken(ADMIN_ROLE_ID)
		const badDelete = await fetch(`${baseUrl}/devices/123`, {
			method: 'DELETE',
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(badDelete.status).toBe(422)

		const id = randomUUID()
		mockDeviceRemover.run.mockResolvedValueOnce(undefined)
		const okDelete = await fetch(`${baseUrl}/devices/${id}`, {
			method: 'DELETE',
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(okDelete.status).toBe(200)
		expect(mockDeviceRemover.run).toHaveBeenCalledWith({
			id,
			user: expect.objectContaining({ roleId: String(ADMIN_ROLE_ID) })
		})
	})

	it('GET /api/v1/devices/uptime/dashboard and /devices/:id/uptime validate dates (422) and return metrics (200)', async () => {
		const token = makeToken(STANDARD_ROLE_ID)

		const badRange = await fetch(
			`${baseUrl}/devices/uptime/dashboard?from=2026-12-20T00:00:00Z&to=2026-12-10T00:00:00Z`,
			{ headers: { Authorization: `Bearer ${token}` } }
		)
		expect(badRange.status).toBe(422)

		mockDeviceUptimeDashboard.run.mockResolvedValueOnce({ globalUptime: 99.8 })
		const okDash = await fetch(
			`${baseUrl}/devices/uptime/dashboard?from=2026-12-01T00:00:00Z&to=2026-12-20T00:00:00Z`,
			{ headers: { Authorization: `Bearer ${token}` } }
		)
		expect(okDash.status).toBe(200)
		expect(mockDeviceUptimeDashboard.run).toHaveBeenCalledWith({
			from: new Date('2026-12-01T00:00:00Z'),
			to: new Date('2026-12-20T00:00:00Z')
		})

		const id = randomUUID()
		mockDeviceUptimeFinder.run.mockResolvedValueOnce({ uptimePercentage: 100 })
		const okItem = await fetch(`${baseUrl}/devices/${id}/uptime`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(okItem.status).toBe(200)
	})
})
