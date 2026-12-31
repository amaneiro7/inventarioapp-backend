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
import { SoftwareDoesNotExistError } from '../../src/Contexts/Software/Software/domain/errors/SoftwareErrors'
import {
	SoftwareApprovalStatusEnum,
	SoftwareLicenseModelEnum,
	SoftwareTypeEnum
} from '../../src/Contexts/Software/Software/domain/entity/Software.dto'
import { SoftwareAssignmentStatusEnum } from '../../src/Contexts/Software/SoftwareAssignment/domain/entity/SoftwareAssignment.dto'
import { InvalidArgumentError } from '../../src/Contexts/Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { type Logger } from '../../src/Contexts/Shared/domain/Logger'
import { errorHandler } from '../../src/apps/Middleware/errorHandler'

const mockAuthorizationService = {
	assertHasPermission: jest.fn(),
	resolveScope: jest.fn()
}
const mockSoftwareFinderAll = { run: jest.fn() }
const mockSoftwareFinder = { run: jest.fn() }
const mockSoftwareCreator = { run: jest.fn() }
const mockSoftwareUpdater = { run: jest.fn() }
const mockSoftwareRemover = { run: jest.fn() }
const mockSoftwareDashboard = { run: jest.fn() }

const mockLicenseFinderAll = { run: jest.fn() }
const mockLicenseFinder = { run: jest.fn() }
const mockLicenseCreator = { run: jest.fn() }
const mockLicenseUpdater = { run: jest.fn() }
const mockLicenseRemover = { run: jest.fn() }

const mockAssignmentFinderAll = { run: jest.fn() }
const mockAssignmentFinder = { run: jest.fn() }
const mockAssigner = { run: jest.fn() }
const mockUnassigner = { run: jest.fn() }
const mockPendingDevicesFinder = { run: jest.fn() }

const noopController = { run: jest.fn((_req, res) => res.status(200).json({ ok: true })) }

jest.mock('../../src/apps/di/container', () => ({
	container: {
		resolve: jest.fn((name: string) => {
			if (name === 'userAuthorizationService') return mockAuthorizationService
			if (name === 'softwareFinderAll') return mockSoftwareFinderAll
			if (name === 'softwareFinder') return mockSoftwareFinder
			if (name === 'softwareCreator') return mockSoftwareCreator
			if (name === 'softwareUpdater') return mockSoftwareUpdater
			if (name === 'softwareRemover') return mockSoftwareRemover
			if (name === 'softwareDashboard') return mockSoftwareDashboard
			if (name === 'softwareLicenseFinderAll') return mockLicenseFinderAll
			if (name === 'softwareLicenseFinder') return mockLicenseFinder
			if (name === 'softwareLicenseCreator') return mockLicenseCreator
			if (name === 'softwareLicenseUpdater') return mockLicenseUpdater
			if (name === 'softwareLicenseRemover') return mockLicenseRemover
			if (name === 'softwareAssignmentFinderAll') return mockAssignmentFinderAll
			if (name === 'softwareAssignmentFinder') return mockAssignmentFinder
			if (name === 'softwareAssigner') return mockAssigner
			if (name === 'softwareUnassigner') return mockUnassigner
			if (name === 'pendingSoftwareDevicesFinder') return mockPendingDevicesFinder

			if (name === 'softwareGetAllController') {
				const {
					SoftwareGetAllController
				} = require('../../src/apps/controllers/software/software.get-all.controller')
				return new SoftwareGetAllController()
			}
			if (name === 'softwareGetController') {
				const { SoftwareGetController } = require('../../src/apps/controllers/software/software.get.controller')
				return new SoftwareGetController()
			}
			if (name === 'softwarePostController') {
				const {
					SoftwarePostController
				} = require('../../src/apps/controllers/software/software.post.controller')
				return new SoftwarePostController()
			}
			if (name === 'softwarePatchController') {
				const {
					SoftwarePatchController
				} = require('../../src/apps/controllers/software/software.patch.controller')
				return new SoftwarePatchController()
			}
			if (name === 'softwareDeleteController') {
				const {
					SoftwareDeleteController
				} = require('../../src/apps/controllers/software/software.delete.controller')
				return new SoftwareDeleteController()
			}
			if (name === 'softwareDashboardGetController') {
				const {
					SoftwareDashboardGetController
				} = require('../../src/apps/controllers/software/software-dashboard.controller')
				return new SoftwareDashboardGetController({ softwareDashboard: mockSoftwareDashboard as never })
			}
			if (name === 'softwareLicenseGetAllController') {
				const {
					SoftwareLicenseGetAllController
				} = require('../../src/apps/controllers/software/software-license.get-all.controller')
				return new SoftwareLicenseGetAllController()
			}
			if (name === 'softwareLicenseGetController') {
				const {
					SoftwareLicenseGetController
				} = require('../../src/apps/controllers/software/software-license.get.controller')
				return new SoftwareLicenseGetController()
			}
			if (name === 'softwareLicensePostController') {
				const {
					SoftwareLicensePostController
				} = require('../../src/apps/controllers/software/software-license.post.controller')
				return new SoftwareLicensePostController()
			}
			if (name === 'softwareLicensePatchController') {
				const {
					SoftwareLicensePatchController
				} = require('../../src/apps/controllers/software/software-license.patch.controller')
				return new SoftwareLicensePatchController()
			}
			if (name === 'softwareLicenseDeleteController') {
				const {
					SoftwareLicenseDeleteController
				} = require('../../src/apps/controllers/software/software-license.delete.controller')
				return new SoftwareLicenseDeleteController()
			}
			if (name === 'softwareAssignmentGetAllController') {
				const {
					SoftwareAssignmentGetAllController
				} = require('../../src/apps/controllers/software/software-assignment.get-all.controller')
				return new SoftwareAssignmentGetAllController()
			}
			if (name === 'softwareAssignmentGetController') {
				const {
					SoftwareAssignmentGetController
				} = require('../../src/apps/controllers/software/software-assignment.get.controller')
				return new SoftwareAssignmentGetController()
			}
			if (name === 'softwareAssignmentPostController') {
				const {
					SoftwareAssignmentPostController
				} = require('../../src/apps/controllers/software/software-assignment.post.controller')
				return new SoftwareAssignmentPostController()
			}
			if (name === 'softwareAssignmentUnassignController') {
				const {
					SoftwareAssignmentUnassignController
				} = require('../../src/apps/controllers/software/software-assignment.unassign.controller')
				return new SoftwareAssignmentUnassignController()
			}
			if (name === 'pendingSoftwareDevicesGetController') {
				const {
					PendingSoftwareDevicesGetController
				} = require('../../src/apps/controllers/software/software-assignment.pending-devices.get.controller')
				return new PendingSoftwareDevicesGetController()
			}
			return noopController
		})
	}
}))

describe('Software, Licenses & Assignments HTTP Routes Integration', () => {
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

		const { register: registerSoftwareRoute } = require('../../src/apps/routes/software/software.route')

		const app: Express = express()
		app.set('query parser', 'extended')
		app.use(express.json())
		app.use(passport.initialize())

		const apiRouter = express.Router()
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
	})

	it('Software catalog: /software/dashboard, list (401/403/200), GET/:id (404), POST (422/201), PATCH (200)', async () => {
		const unauth = await fetch(`${baseUrl}/software/dashboard`)
		expect(unauth.status).toBe(401)

		const token = makeToken(ADMIN_ROLE_ID)
		mockAuthorizationService.assertHasPermission.mockRejectedValueOnce(new ForbiddenError('Sin permiso'))
		const forbidden = await fetch(`${baseUrl}/software/dashboard`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(forbidden.status).toBe(403)

		mockSoftwareDashboard.run.mockResolvedValueOnce({ totalSoftware: 5 })
		const dashOk = await fetch(`${baseUrl}/software/dashboard`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(dashOk.status).toBe(200)

		const id = randomUUID()
		mockSoftwareFinder.run.mockRejectedValueOnce(new SoftwareDoesNotExistError(id))
		const notFound = await fetch(`${baseUrl}/software/${id}`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(notFound.status).toBe(404)

		const invalidPost = await fetch(`${baseUrl}/software/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				name: 'LibreOffice',
				publisher: 'TDF',
				softwareType: 'INVALID_TYPE',
				licenseModel: SoftwareLicenseModelEnum.FREEWARE,
				officialUrl: 'not-a-url'
			})
		})
		expect(invalidPost.status).toBe(422)

		mockSoftwareCreator.run.mockResolvedValueOnce(undefined)
		const validPost = await fetch(`${baseUrl}/software/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				name: 'LibreOffice',
				publisher: 'The Document Foundation',
				softwareType: SoftwareTypeEnum.OFFICE,
				licenseModel: SoftwareLicenseModelEnum.OPEN_SOURCE,
				approvalStatus: SoftwareApprovalStatusEnum.APPROVED,
				compatibleOsFamilies: ['windows', 'linux']
			})
		})
		expect(validPost.status).toBe(201)

		mockSoftwareUpdater.run.mockResolvedValueOnce(undefined)
		const validPatch = await fetch(`${baseUrl}/software/${id}`, {
			method: 'PATCH',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ approvalStatus: SoftwareApprovalStatusEnum.DEPRECATED, version: 0 })
		})
		expect(validPatch.status).toBe(200)
	})

	it('Software licenses & assignments: validates seats/UUIDs (422), domain errors (400), assign (201) and unassign (200)', async () => {
		const token = makeToken(STANDARD_ROLE_ID)
		const softwareId = randomUUID()
		const licenseId = randomUUID()
		const assignmentId = randomUUID()

		const badLicense = await fetch(`${baseUrl}/software-licenses/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				softwareId,
				totalSeats: 0
			})
		})
		expect(badLicense.status).toBe(422)

		mockLicenseCreator.run.mockResolvedValueOnce(undefined)
		const okLicense = await fetch(`${baseUrl}/software-licenses/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				softwareId,
				contractCode: 'EA-2026',
				totalSeats: 25
			})
		})
		expect(okLicense.status).toBe(201)

		// Assignment domain error mapped cleanly
		mockAssigner.run.mockRejectedValueOnce(new InvalidArgumentError('No quedan cupos disponibles en la licencia.'))
		const seatsExhausted = await fetch(`${baseUrl}/software-assignments/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				softwareId,
				softwareLicenseId: licenseId,
				deviceId: randomUUID()
			})
		})
		expect(seatsExhausted.status).toBe(400)

		mockAssigner.run.mockResolvedValueOnce(undefined)
		const assigned = await fetch(`${baseUrl}/software-assignments/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				softwareId,
				softwareLicenseId: licenseId,
				deviceId: randomUUID(),
				installedVersion: '24.8'
			})
		})
		expect(assigned.status).toBe(201)
		expect(mockAssigner.run).toHaveBeenCalledWith(
			expect.objectContaining({
				user: expect.objectContaining({ roleId: String(STANDARD_ROLE_ID) })
			})
		)

		const badUnassign = await fetch(`${baseUrl}/software-assignments/${assignmentId}/unassign`, {
			method: 'PATCH',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ status: 'ACTIVE' })
		})
		expect(badUnassign.status).toBe(422)

		mockUnassigner.run.mockResolvedValueOnce(undefined)
		const okUnassign = await fetch(`${baseUrl}/software-assignments/${assignmentId}/unassign`, {
			method: 'PATCH',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ status: SoftwareAssignmentStatusEnum.UNINSTALLED, notes: 'Equipo reasignado' })
		})
		expect(okUnassign.status).toBe(200)
		expect(mockAuthorizationService.assertHasPermission).toHaveBeenCalledWith(
			expect.any(Object),
			PERMISSIONS.SOFTWARE_ASSIGNMENTS.UNASSIGN
		)
	})

	it('GET /software-assignments/pending-devices validates query params (422) and returns pending devices (200)', async () => {
		const token = makeToken(STANDARD_ROLE_ID)

		const badSoftwareType = await fetch(`${baseUrl}/software-assignments/pending-devices?softwareType=INVALID`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(badSoftwareType.status).toBe(422)

		const badSoftwareId = await fetch(`${baseUrl}/software-assignments/pending-devices?softwareId=not-a-uuid`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(badSoftwareId.status).toBe(422)

		mockPendingDevicesFinder.run.mockResolvedValueOnce({
			data: [
				{
					id: randomUUID(),
					serial: 'SN-123',
					activo: 'ACT-1',
					statusId: '1',
					statusName: 'En Uso',
					categoryId: '1',
					categoryName: 'Computadoras',
					brandName: 'Dell',
					modelName: 'OptiPlex',
					computerName: 'PC-01',
					ipAddress: '10.0.0.5',
					locationId: randomUUID(),
					locationName: 'Piso 2',
					siteName: 'Sede Principal',
					employeeId: null,
					employeeName: null,
					employeeUserName: null,
					createdAt: null,
					updatedAt: null
				}
			],
			total: 1,
			page: 1,
			pageSize: 25,
			totalPages: 1,
			availableTargetSoftware: []
		})

		const okRes = await fetch(
			`${baseUrl}/software-assignments/pending-devices?softwareType=ANTIVIRUS&search=SN-123&page=1&pageSize=10`,
			{ headers: { Authorization: `Bearer ${token}` } }
		)
		expect(okRes.status).toBe(200)
		expect(mockAuthorizationService.assertHasPermission).toHaveBeenCalledWith(
			expect.any(Object),
			PERMISSIONS.SOFTWARE_ASSIGNMENTS.READ_LIST
		)
		expect(mockPendingDevicesFinder.run).toHaveBeenCalledWith(
			expect.objectContaining({
				softwareType: SoftwareTypeEnum.ANTIVIRUS,
				search: 'SN-123',
				page: 1,
				pageSize: 10
			})
		)
	})
})
