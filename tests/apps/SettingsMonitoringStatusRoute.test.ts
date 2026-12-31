import { randomUUID } from 'node:crypto'
import * as http from 'node:http'
import express, { type Express } from 'express'
import passport from 'passport'
import { ExtractJwt, Strategy as JwtStrategy } from 'passport-jwt'
import { config } from '../../src/Contexts/Shared/infrastructure/config'
import { generateAccessToken } from '../../src/Contexts/Auth/domain/service/GenerateToken'
import { StrategyOptions } from '../../src/Contexts/Auth/infrastructure/passport/strategy-options'
import { STANDARD_ROLE_ID } from '../../src/Contexts/User/Role/domain/RoleOptions'
import { PERMISSIONS } from '../../src/Contexts/Shared/domain/permissions'
import { AppSettingKeys } from '../../src/Contexts/AppSettings/domain/entity/SettingsKeys'
import { type Logger } from '../../src/Contexts/Shared/domain/Logger'
import { errorHandler } from '../../src/apps/Middleware/errorHandler'

const mockAuthorizationService = {
	isAdmin: jest.fn(),
	getUserPermissionNames: jest.fn(),
	assertHasPermission: jest.fn()
}

const mockSettingsFinder = {
	findAsBoolean: jest.fn(),
	findAsNumber: jest.fn()
}

const mockDeviceMonitoringDashboard = {
	run: jest.fn()
}

const mockLocationMonitoringDashboard = {
	run: jest.fn()
}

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
			if (name === 'settingsFinder') return mockSettingsFinder
			if (name === 'deviceMonitoringDashboard') return mockDeviceMonitoringDashboard
			if (name === 'locationMonitoringDashboard') return mockLocationMonitoringDashboard
			if (name === 'settingsMonitoringStatusGetController') {
				const {
					SettingsMonitoringStatusGetController
				} = require('../../src/apps/controllers/app-settings/settings.get-monitoring-status.controller')
				return new SettingsMonitoringStatusGetController()
			}
			if (name === 'deviceMonitoringDashboardGetController') {
				const {
					DeviceMonitoringDashboardGetController
				} = require('../../src/apps/controllers/device/device-monitoring-dashboard.controller')
				return new DeviceMonitoringDashboardGetController()
			}
			if (name === 'locationMonitoringDashboardGetController') {
				const {
					LocationMonitoringDashboardGetController
				} = require('../../src/apps/controllers/location/location-monitoring-dashboard.controller')
				return new LocationMonitoringDashboardGetController()
			}
			return noopController
		})
	}
}))

describe('GET /api/v1/settings/monitoring-status & monitoringEnabled flags', () => {
	let server: http.Server
	let baseUrl: string

	const mockLogger = {
		info: jest.fn(),
		error: jest.fn(),
		warn: jest.fn(),
		debug: jest.fn()
	} as unknown as Logger

	const makeToken = () =>
		generateAccessToken({
			id: randomUUID(),
			employeeId: randomUUID(),
			roleId: String(STANDARD_ROLE_ID),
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

		const { register: registerSettingsRoute } = require('../../src/apps/routes/settings/settings.route')
		const {
			DeviceMonitoringDashboardGetController
		} = require('../../src/apps/controllers/device/device-monitoring-dashboard.controller')
		const {
			LocationMonitoringDashboardGetController
		} = require('../../src/apps/controllers/location/location-monitoring-dashboard.controller')

		const app: Express = express()
		app.set('query parser', 'extended')
		app.use(express.json())
		app.use(passport.initialize())

		const apiRouter = express.Router()
		await registerSettingsRoute(apiRouter)
		const devDashCtrl = new DeviceMonitoringDashboardGetController()
		const locDashCtrl = new LocationMonitoringDashboardGetController()
		apiRouter.get('/test/device-monitoring-dashboard', (req, res, next) => {
			req.criteria = {} as never
			return devDashCtrl.run(req, res, next)
		})
		apiRouter.get('/test/location-monitoring-dashboard', (req, res, next) => {
			req.criteria = {} as never
			return locDashCtrl.run(req, res, next)
		})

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
		mockAuthorizationService.isAdmin.mockReturnValue(false)
		mockSettingsFinder.findAsBoolean.mockImplementation(
			async ({ key, fallback }: { key: string; fallback: boolean }) => {
				if (key === AppSettingKeys.DEVICE_MONITORING.ENABLED) return false
				if (key === AppSettingKeys.LOCATION_MONITORING.ENABLED) return true
				return fallback
			}
		)
		mockSettingsFinder.findAsNumber.mockImplementation(async ({ fallback }: { fallback: number }) => fallback)
	})

	it('returns 401 without token and 403 without monitoring/settings permissions', async () => {
		const unauth = await fetch(`${baseUrl}/settings/monitoring-status`)
		expect(unauth.status).toBe(401)

		const token = makeToken()
		mockAuthorizationService.getUserPermissionNames.mockResolvedValueOnce(new Set([PERMISSIONS.DEVICES.READ_LIST]))
		const forbidden = await fetch(`${baseUrl}/settings/monitoring-status`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(forbidden.status).toBe(403)
	})

	it('returns 200 for non-admin user with devices:read-monitoring-dashboard (no settings:read-list required)', async () => {
		const token = makeToken()
		mockAuthorizationService.getUserPermissionNames.mockResolvedValueOnce(
			new Set([PERMISSIONS.DEVICES.READ_MONITORING_DASHBOARD])
		)

		const res = await fetch(`${baseUrl}/settings/monitoring-status`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(res.status).toBe(200)
		const body = (await res.json()) as {
			deviceMonitoring: { enabled: boolean; startHour: number; endHour: number }
			locationMonitoring: { enabled: boolean; startHour: number; endHour: number }
		}
		expect(body.deviceMonitoring.enabled).toBe(false)
		expect(body.locationMonitoring.enabled).toBe(true)
		expect(body.deviceMonitoring.startHour).toBe(8)
	})

	it('includes monitoringEnabled on device and location monitoring dashboard controllers', async () => {
		mockDeviceMonitoringDashboard.run.mockResolvedValueOnce({ online: 4, offline: 1 })
		mockLocationMonitoringDashboard.run.mockResolvedValueOnce({ total: 10, online: 9, offline: 1 })

		const devRes = await fetch(`${baseUrl}/test/device-monitoring-dashboard`)
		expect(devRes.status).toBe(200)
		expect(await devRes.json()).toEqual({ online: 4, offline: 1, monitoringEnabled: false })

		const locRes = await fetch(`${baseUrl}/test/location-monitoring-dashboard`)
		expect(locRes.status).toBe(200)
		expect(await locRes.json()).toEqual({ total: 10, online: 9, offline: 1, monitoringEnabled: true })
	})
})
