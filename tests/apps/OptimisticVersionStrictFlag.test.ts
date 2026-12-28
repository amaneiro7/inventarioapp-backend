import { randomUUID } from 'node:crypto'
import * as http from 'node:http'
import express, { type Express } from 'express'
import passport from 'passport'
import { ExtractJwt, Strategy as JwtStrategy } from 'passport-jwt'
import { generateAccessToken } from '../../src/Contexts/Auth/domain/service/GenerateToken'
import { StrategyOptions } from '../../src/Contexts/Auth/infrastructure/passport/strategy-options'
import { config } from '../../src/Contexts/Shared/infrastructure/config'
import { ADMIN_ROLE_ID } from '../../src/Contexts/User/Role/domain/RoleOptions'
import { type Logger } from '../../src/Contexts/Shared/domain/Logger'
import { errorHandler } from '../../src/apps/Middleware/errorHandler'

const mockAuthorizationService = {
	assertHasPermission: jest.fn().mockResolvedValue(undefined)
}
const noopUpdater = { run: jest.fn().mockResolvedValue(undefined) }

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
			if (
				name === 'deviceUpdater' ||
				name === 'employeeUpdater' ||
				name === 'locationUpdater' ||
				name === 'accessPolicyUpdater'
			) {
				return noopUpdater
			}
			if (name === 'devicePatchController') {
				const { DevicePatchController } = require('../../src/apps/controllers/device/device.patch.controller')
				return new DevicePatchController()
			}
			if (name === 'employeePatchController') {
				const {
					EmployeePatchController
				} = require('../../src/apps/controllers/employee/employee.patch.controller')
				return new EmployeePatchController()
			}
			if (name === 'locationPatchController') {
				const {
					LocationPatchController
				} = require('../../src/apps/controllers/location/location.patch.controller')
				return new LocationPatchController()
			}
			if (name === 'accessPolicyPatchController') {
				const {
					AccessPolicyPatchController
				} = require('../../src/apps/controllers/access-control/access-policy.patch.controller')
				return new AccessPolicyPatchController()
			}
			return { run: jest.fn((_req, res) => res.status(200).json({ ok: true })) }
		})
	}
}))

describe('Strict REQUIRE_OPTIMISTIC_VERSION validator mode', () => {
	let server: http.Server
	let baseUrl: string
	const originalFlag = config.requireOptimisticVersion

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
			roleId: String(ADMIN_ROLE_ID),
			employee: {
				cargoId: 'cargo-1',
				unidadId: 'unidad-1'
			},
			passwordChangeAt: new Date('2026-12-01T00:00:00.000Z'),
			passwordNeverExpires: true
		} as never)

	beforeAll(async () => {
		config.requireOptimisticVersion = true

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

		const { register: registerDevice } = require('../../src/apps/routes/device/device.route')
		const { register: registerEmployee } = require('../../src/apps/routes/employee/employee.route')
		const { register: registerLocation } = require('../../src/apps/routes/location/location.route')
		const { register: registerAccessPolicy } = require('../../src/apps/routes/access-control/access-control.route')

		const app: Express = express()
		app.set('query parser', 'extended')
		app.use(express.json())
		app.use(passport.initialize())

		const apiRouter = express.Router()
		await registerDevice(apiRouter)
		await registerEmployee(apiRouter)
		await registerLocation(apiRouter)
		await registerAccessPolicy(apiRouter)
		app.use('/api/v1', apiRouter)
		app.use(errorHandler(mockLogger))

		server = await new Promise<http.Server>(resolve => {
			const s = app.listen(0, () => resolve(s))
		})
		const address = server.address() as { port: number }
		baseUrl = `http://127.0.0.1:${address.port}/api/v1`
	})

	afterAll(async () => {
		config.requireOptimisticVersion = originalFlag
		if (server) {
			server.closeAllConnections?.()
			await new Promise<void>(resolve => server.close(() => resolve()))
		}
	})

	beforeEach(() => {
		jest.clearAllMocks()
	})

	it('enables strict requireOptimisticVersion by default unless explicitly disabled', () => {
		expect(originalFlag).toBe(true)
	})

	it('requires integer version >= 0 across Device, Employee, Location and AccessPolicy PATCH when requireOptimisticVersion is true', async () => {
		const token = makeToken()
		const id = randomUUID()
		const endpoints = [
			{ path: `/devices/${id}`, bodyWithoutVersion: { observation: 'test' } },
			{ path: `/employees/${id}`, bodyWithoutVersion: { name: 'Ana' } },
			{ path: `/locations/${id}`, bodyWithoutVersion: { name: 'Sede Norte' } },
			{ path: `/access-policies/${id}`, bodyWithoutVersion: { name: 'Politica A' } }
		]

		for (const ep of endpoints) {
			const missingVersion = await fetch(`${baseUrl}${ep.path}`, {
				method: 'PATCH',
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify(ep.bodyWithoutVersion)
			})
			expect(missingVersion.status).toBe(422)

			const withVersion = await fetch(`${baseUrl}${ep.path}`, {
				method: 'PATCH',
				headers: {
					Authorization: `Bearer ${token}`,
					'Content-Type': 'application/json'
				},
				body: JSON.stringify({ ...ep.bodyWithoutVersion, version: 0 })
			})
			expect(withVersion.status).toBe(200)
		}
	})
})
