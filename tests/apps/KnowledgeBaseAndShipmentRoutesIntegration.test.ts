import { randomUUID } from 'node:crypto'
import * as fs from 'node:fs/promises'
import * as http from 'node:http'
import * as os from 'node:os'
import * as path from 'node:path'
import express, { type Express } from 'express'
import passport from 'passport'
import { ExtractJwt, Strategy as JwtStrategy } from 'passport-jwt'
import { PERMISSIONS } from '../../src/Contexts/Shared/domain/permissions'
import { config } from '../../src/Contexts/Shared/infrastructure/config'
import { generateAccessToken } from '../../src/Contexts/Auth/domain/service/GenerateToken'
import { StrategyOptions } from '../../src/Contexts/Auth/infrastructure/passport/strategy-options'
import { ADMIN_ROLE_ID } from '../../src/Contexts/User/Role/domain/RoleOptions'
import {
	ManualFormatEnum,
	ManualStatusEnum,
	ManualTypeEnum
} from '../../src/Contexts/KnowledgeBase/Manual/domain/entity/Manual.dto'
import {
	KnownErrorSeverityEnum,
	KnownErrorStatusEnum
} from '../../src/Contexts/KnowledgeBase/KnownError/domain/entity/KnownError.dto'
import { ManualDoesNotExistError } from '../../src/Contexts/KnowledgeBase/Manual/domain/errors/ManualErrors'
import { type Logger } from '../../src/Contexts/Shared/domain/Logger'
import { errorHandler } from '../../src/apps/Middleware/errorHandler'

const mockAuthorizationService = {
	assertHasPermission: jest.fn(),
	resolveScope: jest.fn()
}
const mockKbDashboard = { run: jest.fn() }
const mockManualFinderAll = { run: jest.fn() }
const mockManualFinder = { run: jest.fn() }
const mockManualCreator = { run: jest.fn() }
const mockManualUpdater = { run: jest.fn() }
const mockManualPublisher = { run: jest.fn() }
const mockManualDownloader = { run: jest.fn() }
const mockManualRemover = { run: jest.fn() }

const mockKnownErrorFinderAll = { run: jest.fn() }
const mockKnownErrorFinder = { run: jest.fn() }
const mockKnownErrorCreator = { run: jest.fn() }
const mockKnownErrorUpdater = { run: jest.fn() }
const mockKnownErrorVerifier = { run: jest.fn() }
const mockKnownErrorRemover = { run: jest.fn() }

const mockShipmentFinderAll = { run: jest.fn() }
const mockShipmentFinder = { run: jest.fn() }
const mockShipmentCreator = { run: jest.fn() }
const mockShipmentUpdater = { run: jest.fn() }
const mockShipmentDashboard = { run: jest.fn() }

const noopController = { run: jest.fn((_req, res) => res.status(200).json({ ok: true })) }

jest.mock('../../src/apps/di/container', () => ({
	container: {
		resolve: jest.fn((name: string) => {
			if (name === 'userAuthorizationService') return mockAuthorizationService
			if (name === 'knowledgeBaseDashboard') return mockKbDashboard
			if (name === 'manualFinderAll') return mockManualFinderAll
			if (name === 'manualFinder') return mockManualFinder
			if (name === 'manualCreator') return mockManualCreator
			if (name === 'manualUpdater') return mockManualUpdater
			if (name === 'manualPublisher') return mockManualPublisher
			if (name === 'manualDownloader') return mockManualDownloader
			if (name === 'manualRemover') return mockManualRemover
			if (name === 'knownErrorFinderAll') return mockKnownErrorFinderAll
			if (name === 'knownErrorFinder') return mockKnownErrorFinder
			if (name === 'knownErrorCreator') return mockKnownErrorCreator
			if (name === 'knownErrorUpdater') return mockKnownErrorUpdater
			if (name === 'knownErrorVerifier') return mockKnownErrorVerifier
			if (name === 'knownErrorRemover') return mockKnownErrorRemover
			if (name === 'shipmentFinderAll') return mockShipmentFinderAll
			if (name === 'shipmentFinder') return mockShipmentFinder
			if (name === 'shipmentCreator') return mockShipmentCreator
			if (name === 'shipmentUpdater') return mockShipmentUpdater
			if (name === 'shipmentDashboard') return mockShipmentDashboard

			if (name === 'knowledgeBaseDashboardGetController') {
				const {
					KnowledgeBaseDashboardGetController
				} = require('../../src/apps/controllers/knowledge-base/knowledge-base-dashboard.controller')
				return new KnowledgeBaseDashboardGetController({
					knowledgeBaseDashboard: mockKbDashboard as never
				})
			}
			if (name === 'manualGetAllController') {
				const {
					ManualGetAllController
				} = require('../../src/apps/controllers/knowledge-base/manual.get-all.controller')
				return new ManualGetAllController()
			}
			if (name === 'manualGetController') {
				const {
					ManualGetController
				} = require('../../src/apps/controllers/knowledge-base/manual.get.controller')
				return new ManualGetController()
			}
			if (name === 'manualPostController') {
				const {
					ManualPostController
				} = require('../../src/apps/controllers/knowledge-base/manual.post.controller')
				return new ManualPostController()
			}
			if (name === 'manualPatchController') {
				const {
					ManualPatchController
				} = require('../../src/apps/controllers/knowledge-base/manual.patch.controller')
				return new ManualPatchController()
			}
			if (name === 'manualPublishController') {
				const {
					ManualPublishController
				} = require('../../src/apps/controllers/knowledge-base/manual.publish.controller')
				return new ManualPublishController()
			}
			if (name === 'manualDownloadController') {
				const {
					ManualDownloadController
				} = require('../../src/apps/controllers/knowledge-base/manual.download.controller')
				return new ManualDownloadController()
			}
			if (name === 'manualDeleteController') {
				const {
					ManualDeleteController
				} = require('../../src/apps/controllers/knowledge-base/manual.delete.controller')
				return new ManualDeleteController()
			}
			if (name === 'knownErrorGetAllController') {
				const {
					KnownErrorGetAllController
				} = require('../../src/apps/controllers/knowledge-base/known-error.get-all.controller')
				return new KnownErrorGetAllController()
			}
			if (name === 'knownErrorGetController') {
				const {
					KnownErrorGetController
				} = require('../../src/apps/controllers/knowledge-base/known-error.get.controller')
				return new KnownErrorGetController()
			}
			if (name === 'knownErrorPostController') {
				const {
					KnownErrorPostController
				} = require('../../src/apps/controllers/knowledge-base/known-error.post.controller')
				return new KnownErrorPostController()
			}
			if (name === 'knownErrorPatchController') {
				const {
					KnownErrorPatchController
				} = require('../../src/apps/controllers/knowledge-base/known-error.patch.controller')
				return new KnownErrorPatchController()
			}
			if (name === 'knownErrorVerifyController') {
				const {
					KnownErrorVerifyController
				} = require('../../src/apps/controllers/knowledge-base/known-error.verify.controller')
				return new KnownErrorVerifyController()
			}
			if (name === 'knownErrorDeleteController') {
				const {
					KnownErrorDeleteController
				} = require('../../src/apps/controllers/knowledge-base/known-error.delete.controller')
				return new KnownErrorDeleteController()
			}
			if (name === 'shipmentGetAllController') {
				const {
					ShipmentGetAllController
				} = require('../../src/apps/controllers/shipments/shipment.get-all.controller')
				return new ShipmentGetAllController()
			}
			if (name === 'shipmentGetController') {
				const {
					ShipmentGetController
				} = require('../../src/apps/controllers/shipments/shipment.get.controller')
				return new ShipmentGetController()
			}
			if (name === 'shipmentPostController') {
				const {
					ShipmentPostController
				} = require('../../src/apps/controllers/shipments/shipment.post.controller')
				return new ShipmentPostController()
			}
			if (name === 'shipmentPatchController') {
				const {
					ShipmentPatchController
				} = require('../../src/apps/controllers/shipments/shipment.patch.controller')
				return new ShipmentPatchController()
			}
			if (name === 'shipmentDashboardController') {
				const {
					ShipmentDashboardGetController
				} = require('../../src/apps/controllers/shipments/shipment-dashboard.controller')
				return new ShipmentDashboardGetController({ shipmentDashboard: mockShipmentDashboard as never })
			}
			return noopController
		})
	}
}))

describe('KnowledgeBase & Shipment HTTP Routes Integration', () => {
	let server: http.Server
	let baseUrl: string
	let tempDir: string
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
			employee: {
				cargoId: 'cargo-1',
				unidadId: 'unidad-1'
			},
			passwordChangeAt: new Date('2026-12-01T00:00:00.000Z'),
			passwordNeverExpires: true
		} as never)

	beforeAll(async () => {
		tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'kb-route-test-'))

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

		const { register: registerKbRoute } = require('../../src/apps/routes/knowledge-base/knowledge-base.route')
		const { register: registerShipmentRoute } = require('../../src/apps/routes/shipment/shipment.route')

		const app: Express = express()
		app.set('query parser', 'extended')
		app.use(express.json())
		app.use(passport.initialize())

		const apiRouter = express.Router()
		await registerKbRoute(apiRouter)
		await registerShipmentRoute(apiRouter)
		app.use('/api/v1', apiRouter)
		app.use(errorHandler(mockLogger))

		server = await new Promise<http.Server>(resolve => {
			const s = app.listen(0, () => resolve(s))
		})
		const address = server.address() as { port: number }
		baseUrl = `http://127.0.0.1:${address.port}/api/v1`
	})

	afterAll(async () => {
		if (server) {
			server.closeAllConnections?.()
			await new Promise<void>(resolve => server.close(() => resolve()))
		}
		await fs.rm(tempDir, { recursive: true, force: true })
	})

	beforeEach(() => {
		jest.clearAllMocks()
		mockAuthorizationService.assertHasPermission.mockResolvedValue(undefined)
	})

	it('KnowledgeBase Manuals: handles JSON validation (422), rejects non-PDF upload (400), accepts multipart PDF (201) and serves download (200)', async () => {
		const unauth = await fetch(`${baseUrl}/knowledge-base/dashboard`)
		expect(unauth.status).toBe(401)

		const token = makeToken()
		mockKbDashboard.run.mockResolvedValueOnce({ manualsCount: 3 })
		const dash = await fetch(`${baseUrl}/knowledge-base/dashboard`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(dash.status).toBe(200)

		const badJson = await fetch(`${baseUrl}/manuals/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				title: 'AB',
				manualType: ManualTypeEnum.USER_GUIDE,
				format: ManualFormatEnum.MARKDOWN
			})
		})
		expect(badJson.status).toBe(422)

		// Reject non-PDF upload in manualPdfUpload
		const badForm = new FormData()
		badForm.append('title', 'Guia VPN')
		badForm.append('manualType', ManualTypeEnum.USER_GUIDE)
		badForm.append('format', ManualFormatEnum.PDF)
		badForm.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt')
		const badUpload = await fetch(`${baseUrl}/manuals/`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}` },
			body: badForm
		})
		expect(badUpload.status).toBe(400)

		// Accept valid multipart PDF with JSON array string fields parsed by parseManualMultipartBody
		const createdId = randomUUID()
		mockManualCreator.run.mockResolvedValueOnce({ id: createdId })
		const okForm = new FormData()
		okForm.append('title', 'Instalacion Impresora Fiscal')
		okForm.append('manualType', ManualTypeEnum.INSTALLATION)
		okForm.append('format', ManualFormatEnum.HYBRID)
		okForm.append('categoryIds', JSON.stringify(['3', '4']))
		okForm.append('file', new Blob(['%PDF-1.4 mock'], { type: 'application/pdf' }), 'guia.pdf')

		const okUpload = await fetch(`${baseUrl}/manuals/`, {
			method: 'POST',
			headers: { Authorization: `Bearer ${token}` },
			body: okForm
		})
		expect(okUpload.status).toBe(201)
		expect(mockManualCreator.run).toHaveBeenCalledWith({
			params: expect.objectContaining({
				title: 'Instalacion Impresora Fiscal',
				categoryIds: ['3', '4'],
				authorUserId: userId
			}),
			file: expect.objectContaining({
				originalname: 'guia.pdf'
			})
		})

		// Publish & Download
		mockManualPublisher.run.mockResolvedValueOnce(undefined)
		const publishRes = await fetch(`${baseUrl}/manuals/${createdId}/publish`, {
			method: 'PATCH',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ status: ManualStatusEnum.PUBLISHED })
		})
		expect(publishRes.status).toBe(200)
		expect(mockManualPublisher.run).toHaveBeenCalledWith({
			id: createdId,
			status: ManualStatusEnum.PUBLISHED,
			updatedByUserId: userId
		})

		const samplePdf = path.join(tempDir, 'sample.pdf')
		await fs.writeFile(samplePdf, '%PDF-1.4 sample')
		mockManualDownloader.run.mockResolvedValueOnce({
			absolutePath: samplePdf,
			originalFileName: 'guia-descargada.pdf',
			mimeType: 'application/pdf'
		})
		const dlRes = await fetch(`${baseUrl}/manuals/${createdId}/download`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(dlRes.status).toBe(200)
		expect(dlRes.headers.get('content-type')).toContain('application/pdf')

		mockManualDownloader.run.mockRejectedValueOnce(new ManualDoesNotExistError(createdId))
		const missingDl = await fetch(`${baseUrl}/manuals/${createdId}/download`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(missingDl.status).toBe(404)
	})

	it('KnowledgeBase KnownErrors & Shipments: validates (422), creates (201), verifies (200) and updates (200)', async () => {
		const token = makeToken()
		const errId = randomUUID()

		const badKnownError = await fetch(`${baseUrl}/known-errors/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				code: 'KE-01',
				title: 'Fallo de spooler',
				symptoms: 'x',
				resolutionSteps: 'Reiniciar servicio',
				severity: KnownErrorSeverityEnum.HIGH
			})
		})
		expect(badKnownError.status).toBe(422)

		mockKnownErrorCreator.run.mockResolvedValueOnce({ id: errId })
		const okKnownError = await fetch(`${baseUrl}/known-errors/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				code: 'KE-01',
				title: 'Fallo de spooler',
				symptoms: 'La cola de impresion se detiene',
				resolutionSteps: 'Reiniciar spooler y limpiar trabajos',
				severity: KnownErrorSeverityEnum.HIGH
			})
		})
		expect(okKnownError.status).toBe(201)
		expect(mockKnownErrorCreator.run).toHaveBeenCalledWith(
			expect.objectContaining({
				reportedByUserId: userId
			})
		)

		mockKnownErrorVerifier.run.mockResolvedValueOnce(undefined)
		const verifyRes = await fetch(`${baseUrl}/known-errors/${errId}/verify`, {
			method: 'PATCH',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ status: KnownErrorStatusEnum.RESOLVED })
		})
		expect(verifyRes.status).toBe(200)
		expect(mockKnownErrorVerifier.run).toHaveBeenCalledWith({
			id: errId,
			verifiedByUserId: userId,
			status: KnownErrorStatusEnum.RESOLVED
		})

		// Shipments
		mockShipmentDashboard.run.mockResolvedValueOnce({ totalShipments: 4 })
		const shipDash = await fetch(`${baseUrl}/shipments/dashboard`, {
			headers: { Authorization: `Bearer ${token}` }
		})
		expect(shipDash.status).toBe(200)

		const badShipment = await fetch(`${baseUrl}/shipments/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				origin: 'not-uuid',
				destination: randomUUID(),
				shipmentDate: '2026-12-22T00:00:00Z',
				status: 'PENDING',
				reason: 'Traslado',
				deviceIds: []
			})
		})
		expect(badShipment.status).toBe(422)

		const shipId = randomUUID()
		mockShipmentCreator.run.mockResolvedValueOnce(undefined)
		const okShipment = await fetch(`${baseUrl}/shipments/`, {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				origin: randomUUID(),
				destination: randomUUID(),
				shipmentDate: '2026-12-22T00:00:00Z',
				status: 'IN_TRANSIT',
				reason: 'Asignacion de sucursal',
				deviceIds: [randomUUID()]
			})
		})
		expect(okShipment.status).toBe(201)

		mockShipmentUpdater.run.mockResolvedValueOnce(undefined)
		const patchShipment = await fetch(`${baseUrl}/shipments/${shipId}`, {
			method: 'PATCH',
			headers: {
				Authorization: `Bearer ${token}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({ status: 'DELIVERED' })
		})
		expect(patchShipment.status).toBe(200)
		expect(mockAuthorizationService.assertHasPermission).toHaveBeenCalledWith(
			expect.any(Object),
			PERMISSIONS.SHIPMENTS.UPDATE
		)
	})
})
