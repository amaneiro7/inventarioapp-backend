import * as os from 'node:os'
import * as path from 'node:path'
import * as fs from 'node:fs/promises'
import { TicketCreator } from '../../../src/Contexts/Ticket/Ticket/application/TicketCreator'
import { TicketFinder } from '../../../src/Contexts/Ticket/Ticket/application/TicketFinder'
import { TicketRedirector } from '../../../src/Contexts/Ticket/Ticket/application/TicketRedirector'
import { TicketApprover } from '../../../src/Contexts/Ticket/Ticket/application/TicketApprover'
import { TicketCommentCreator } from '../../../src/Contexts/Ticket/Ticket/application/TicketCommentCreator'
import { TicketAttachmentManager } from '../../../src/Contexts/Ticket/Ticket/application/TicketAttachmentManager'
import { LocalTicketAttachmentStorageService } from '../../../src/Contexts/Ticket/Ticket/infrastructure/LocalTicketAttachmentStorageService'
import {
	TicketApprovalStatusEnum,
	TicketPriorityEnum,
	TicketRoutingModeEnum,
	TicketSlaStatusEnum,
	TicketStatusEnum,
	TicketTypeEnum,
	TicketVisibilityScopeEnum
} from '../../../src/Contexts/Ticket/domain/TicketEnums'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { TicketSelfUnitCreationForbiddenError } from '../../../src/Contexts/Ticket/Ticket/domain/errors/TicketErrors'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import type {
	TicketActorContext,
	TicketDetailDto,
	TicketDto
} from '../../../src/Contexts/Ticket/Ticket/domain/entity/Ticket.dto'
import type { TicketRepository } from '../../../src/Contexts/Ticket/Ticket/domain/repository/TicketRepository'
import type { TicketCatalogRepository } from '../../../src/Contexts/Ticket/Catalog/domain/repository/TicketCatalogRepository'
import type { TicketTemplateDto } from '../../../src/Contexts/Ticket/Catalog/domain/entity/TicketCatalog.dto'
import type { EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'

const TICKET_ID = '11111111-1111-4111-8111-111111111111'
const TPL_PUBLIC_ID = '22222222-2222-4222-8222-222222222222'
const TPL_RESTRICTED_ID = '33333333-3333-4333-8333-333333333333'
const AREA_1_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-111111111111'
const CAT_1_ID = 'bbbbbbbb-bbbb-4bbb-8bbb-111111111111'
const LOC_1_ID = 'cccccccc-cccc-4ccc-8ccc-111111111111'
const UNIT_TI_OCC = '44444444-4444-4444-8444-444444444444'
const UNIT_SECURITY = '55555555-5555-4555-8555-555555555555'
const UNIT_PORTAL = '66666666-6666-4666-8666-666666666666'
const USER_PORTAL_ID = '77777777-7777-4777-8777-111111111111'
const USER_SEC_ID = '77777777-7777-4777-8777-222222222222'
const USER_TECH_ID = '77777777-7777-4777-8777-333333333333'
const USER_BOSS_ID = '77777777-7777-4777-8777-444444444444'
const EMP_PORTAL_ID = '88888888-8888-4888-8888-111111111111'
const EMP_SEC_ID = '88888888-8888-4888-8888-222222222222'
const EMP_TECH_ID = '88888888-8888-4888-8888-333333333333'
const EMP_BOSS_ID = '88888888-8888-4888-8888-444444444444'
const EMP_OTHER_ID = '88888888-8888-4888-8888-555555555555'
const APPROVAL_1_ID = '99999999-9999-4999-8999-111111111111'

function makeActor(overrides: Partial<TicketActorContext> = {}): TicketActorContext {
	return {
		userId: USER_PORTAL_ID,
		employeeId: EMP_PORTAL_ID,
		roleId: '8',
		userType: UserTypeEnum.PORTAL,
		unidadId: UNIT_PORTAL,
		accessibleUnidadIds: [UNIT_PORTAL],
		isAdmin: false,
		canReadList: false,
		canRead: false,
		canCreateOnBehalf: false,
		canCreateForOwnUnit: false,
		canClaim: false,
		canAssign: false,
		canUpdate: false,
		canRedirect: false,
		canResolve: false,
		canClose: false,
		canCancel: false,
		canApprove: false,
		canCommentInternal: false,
		canManageCrossUnit: false,
		...overrides
	}
}

function makeTemplate(overrides: Partial<TicketTemplateDto> = {}): TicketTemplateDto {
	return {
		id: TPL_PUBLIC_ID,
		categoryId: CAT_1_ID,
		name: 'Falla de PC',
		description: null,
		type: TicketTypeEnum.INCIDENT,
		defaultPriority: TicketPriorityEnum.MEDIUM,
		firstResponseMinutes: 60,
		resolutionMinutes: 480,
		routingMode: TicketRoutingModeEnum.BY_REGION,
		defaultUnidadId: UNIT_TI_OCC,
		allowFirstContactResolution: false,
		allowSelfClaim: true,
		allowSelfUnitCreation: false,
		requiresApproval: false,
		approverStrategy: null,
		approverUnidadId: null,
		approverUserId: null,
		visibilityScope: TicketVisibilityScopeEnum.ALL_USERS,
		allowedCreatorUnidadIds: [],
		requiresDevice: false,
		requiresLocation: true,
		formSchema: [],
		defaultChecklist: ['Verificar encendido'],
		suggestedManualIds: [],
		suggestedKnownErrorIds: [],
		isActive: true,
		sortOrder: 0,
		version: 0,
		...overrides
	}
}

function makeTicketDto(overrides: Partial<TicketDto> = {}): TicketDto {
	const now = new Date('2026-12-28T13:00:00.000Z')
	return {
		id: TICKET_ID,
		code: 'TK-2026-00001',
		parentTicketId: null,
		templateId: TPL_PUBLIC_ID,
		areaId: AREA_1_ID,
		categoryId: CAT_1_ID,
		type: TicketTypeEnum.INCIDENT,
		priority: TicketPriorityEnum.MEDIUM,
		status: TicketStatusEnum.OPEN,
		title: 'No enciende el monitor',
		description: 'Al llegar en la mañana no daba señal',
		reporterUserId: USER_PORTAL_ID,
		affectedEmployeeId: EMP_PORTAL_ID,
		assignedUnidadId: UNIT_TI_OCC,
		assignedToUserId: null,
		locationId: LOC_1_ID,
		locationDetail: null,
		contactPhone: null,
		deviceId: null,
		softwareId: null,
		knownErrorId: null,
		customFields: {},
		firstResponseDueAt: now,
		firstRespondedAt: null,
		resolutionDueAt: now,
		resolvedAt: null,
		closedAt: null,
		slaPausedAt: null,
		slaPausedMinutes: 0,
		slaStatus: TicketSlaStatusEnum.ON_TRACK,
		resolutionSummary: null,
		cancellationReason: null,
		autoCloseAt: null,
		csatRating: null,
		csatComment: null,
		csatExpiresAt: null,
		resolvedByFirstContact: false,
		version: 0,
		createdAt: now,
		updatedAt: now,
		...overrides
	}
}

describe('Ticket granular use cases & LocalTicketAttachmentStorageService', () => {
	let ticketRepo: jest.Mocked<TicketRepository>
	let catalogRepo: jest.Mocked<TicketCatalogRepository>
	let employeeRepo: jest.Mocked<EmployeeRepository>
	let storage: LocalTicketAttachmentStorageService
	let tmpDir: string
	let creator: TicketCreator
	let finder: TicketFinder
	let redirector: TicketRedirector
	let approver: TicketApprover
	let commentCreator: TicketCommentCreator
	let attachmentManager: TicketAttachmentManager

	beforeEach(async () => {
		tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'ticket-attachments-test-'))
		storage = new LocalTicketAttachmentStorageService(tmpDir)

		ticketRepo = {
			nextCode: jest.fn().mockResolvedValue('TK-2026-00002'),
			createWithInitialRecords: jest.fn().mockImplementation(async params => ({
				...params.ticket,
				approvals: params.approval
					? [
							{
								id: APPROVAL_1_ID,
								ticketId: params.ticket.id,
								...params.approval,
								createdAt: params.ticket.createdAt,
								updatedAt: params.ticket.updatedAt
							}
						]
					: [],
				comments: [],
				attachments: [],
				checklist: [],
				activities: []
			})),
			save: jest.fn().mockImplementation(async dto => dto),
			findById: jest.fn().mockResolvedValue(makeTicketDto()),
			findDetailById: jest.fn().mockImplementation(async (_id, options) => {
				const detail: TicketDetailDto = {
					...makeTicketDto(),
					approvals: [],
					comments: options?.includeInternalComments
						? [
								{
									id: 'c-pub',
									ticketId: TICKET_ID,
									authorUserId: USER_TECH_ID,
									body: 'Público',
									isInternal: false,
									createdAt: new Date(),
									updatedAt: new Date()
								},
								{
									id: 'c-int',
									ticketId: TICKET_ID,
									authorUserId: USER_TECH_ID,
									body: 'Nota interna',
									isInternal: true,
									createdAt: new Date(),
									updatedAt: new Date()
								}
							]
						: [
								{
									id: 'c-pub',
									ticketId: TICKET_ID,
									authorUserId: USER_TECH_ID,
									body: 'Público',
									isInternal: false,
									createdAt: new Date(),
									updatedAt: new Date()
								}
							],
					attachments: [],
					checklist: [],
					activities: []
				}
				return detail
			}),
			list: jest.fn().mockResolvedValue({ data: [], total: 0, page: 1, pageSize: 20 }),
			addComment: jest.fn().mockImplementation(async c => ({
				id: 'c-new',
				...c,
				createdAt: new Date(),
				updatedAt: new Date()
			})),
			addAttachment: jest.fn().mockImplementation(async a => ({
				id: 'att-1',
				...a,
				createdAt: new Date(),
				updatedAt: new Date()
			})),
			findAttachmentById: jest.fn(),
			updateChecklistItem: jest.fn(),
			recordActivity: jest.fn()
		} as unknown as jest.Mocked<TicketRepository>

		catalogRepo = {
			findTemplateById: jest.fn().mockResolvedValue(makeTemplate()),
			findCategoryById: jest.fn().mockResolvedValue({
				id: CAT_1_ID,
				areaId: AREA_1_ID,
				name: 'Hardware',
				description: null,
				defaultUnidadId: null,
				isActive: true,
				sortOrder: 0,
				version: 0
			}),
			listRoutingRules: jest.fn().mockResolvedValue([
				{
					id: 'rule-1',
					areaId: AREA_1_ID,
					categoryId: null,
					templateId: null,
					regionId: 'reg-occ',
					administrativeRegionId: null,
					targetUnidadId: UNIT_TI_OCC,
					priority: 1,
					isActive: true
				}
			]),
			findLocationGeoContext: jest.fn().mockResolvedValue({
				locationId: LOC_1_ID,
				regionId: 'reg-occ',
				administrativeRegionId: null
			})
		} as unknown as jest.Mocked<TicketCatalogRepository>

		employeeRepo = {
			findById: jest.fn().mockResolvedValue({
				id: EMP_PORTAL_ID,
				unidadId: UNIT_PORTAL,
				locationId: LOC_1_ID,
				email: 'portal@example.com'
			})
		} as unknown as jest.Mocked<EmployeeRepository>

		const eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as never
		const mailer = { send: jest.fn().mockResolvedValue({ sent: false, reason: 'DISABLED' }) }

		creator = new TicketCreator({
			ticketRepository: ticketRepo,
			ticketCatalogRepository: catalogRepo,
			employeeRepository: employeeRepo,
			eventBus,
			notificationMailer: mailer
		})
		finder = new TicketFinder({ ticketRepository: ticketRepo })
		redirector = new TicketRedirector({
			ticketRepository: ticketRepo,
			ticketCatalogRepository: catalogRepo,
			ticketCreator: creator,
			eventBus
		})
		approver = new TicketApprover({
			ticketRepository: ticketRepo,
			ticketCatalogRepository: catalogRepo,
			eventBus
		})
		commentCreator = new TicketCommentCreator({ ticketRepository: ticketRepo })
		attachmentManager = new TicketAttachmentManager({
			ticketRepository: ticketRepo,
			ticketAttachmentStorageService: storage
		})
	})

	afterEach(async () => {
		await fs.rm(tmpDir, { recursive: true, force: true })
	})

	it('creates self-service ticket and routes by location region', async () => {
		const created = await creator.run(makeActor(), {
			templateId: TPL_PUBLIC_ID,
			title: 'Monitor sin señal',
			description: 'Pantalla negra al encender'
		})

		expect(created.code).toBe('TK-2026-00002')
		expect(created.assignedUnidadId).toBe(UNIT_TI_OCC)
		expect(created.status).toBe(TicketStatusEnum.OPEN)
	})

	it('blocks creating tickets on behalf of another employee without create-on-behalf permission', async () => {
		await expect(
			creator.run(makeActor(), {
				templateId: TPL_PUBLIC_ID,
				title: 'Caso ajeno',
				description: 'Para otro empleado',
				affectedEmployeeId: EMP_OTHER_ID
			})
		).rejects.toThrow(ForbiddenError)
	})

	it('enforces RESTRICTED_UNITS visibility (only Seguridad de Datos unit may create)', async () => {
		catalogRepo.findTemplateById.mockResolvedValue(
			makeTemplate({
				id: TPL_RESTRICTED_ID,
				visibilityScope: TicketVisibilityScopeEnum.RESTRICTED_UNITS,
				allowedCreatorUnidadIds: [UNIT_SECURITY]
			})
		)

		await expect(
			creator.run(makeActor(), {
				templateId: TPL_RESTRICTED_ID,
				title: 'Alta de usuario',
				description: 'Nuevo ingreso'
			})
		).rejects.toThrow(ForbiddenError)

		const created = await creator.run(
			makeActor({
				userId: USER_SEC_ID,
				employeeId: EMP_SEC_ID,
				userType: UserTypeEnum.STAFF,
				unidadId: UNIT_SECURITY,
				accessibleUnidadIds: [UNIT_SECURITY]
			}),
			{
				templateId: TPL_RESTRICTED_ID,
				title: 'Alta de usuario',
				description: 'Nuevo ingreso'
			}
		)
		expect(created.templateId).toBe(TPL_RESTRICTED_ID)
	})

	it('hides internal comments from Portal users and rejects posting internal notes', async () => {
		const portalDetail = await finder.run(makeActor(), TICKET_ID)
		expect(portalDetail.comments).toHaveLength(1)
		expect(portalDetail.comments[0].isInternal).toBe(false)

		const techDetail = await finder.run(
			makeActor({
				userId: USER_TECH_ID,
				employeeId: EMP_TECH_ID,
				canReadList: true,
				canCommentInternal: true,
				unidadId: UNIT_TI_OCC,
				accessibleUnidadIds: [UNIT_TI_OCC]
			}),
			TICKET_ID
		)
		expect(techDetail.comments).toHaveLength(2)

		await expect(
			commentCreator.run(makeActor(), TICKET_ID, { body: 'Intento interno', isInternal: true })
		).rejects.toThrow(ForbiddenError)
	})

	it('cancels original ticket and creates linked cloned ticket on cancelAndClone', async () => {
		const tech = makeActor({
			userId: USER_TECH_ID,
			employeeId: EMP_TECH_ID,
			userType: UserTypeEnum.STAFF,
			unidadId: UNIT_TI_OCC,
			accessibleUnidadIds: [UNIT_TI_OCC],
			canRedirect: true,
			canCreateOnBehalf: true
		})

		// El ticket mal creado llegó a TI y se anula/clona hacia una plantilla de otra unidad (UNIT_SECURITY)
		catalogRepo.findTemplateById.mockResolvedValue(
			makeTemplate({
				routingMode: TicketRoutingModeEnum.FIXED_UNIT,
				defaultUnidadId: UNIT_SECURITY
			})
		)

		const result = await redirector.cancelAndClone(tech, TICKET_ID, {
			templateId: TPL_PUBLIC_ID,
			reason: 'Plantilla incorrecta'
		})

		expect(result.cancelledTicket.status).toBe(TicketStatusEnum.CANCELLED)
		expect(result.clonedTicket.parentTicketId).toBe(TICKET_ID)
		expect(result.clonedTicket.assignedUnidadId).toBe(UNIT_SECURITY)
		expect(result.clonedTicket.code).toBe('TK-2026-00002')
	})

	it('validates magic bytes and blocks path traversal on attachments', async () => {
		const fakePdf = Buffer.from('NOT_A_REAL_PDF_FILE')
		await expect(
			attachmentManager.upload(makeActor(), TICKET_ID, {
				buffer: fakePdf,
				originalName: 'fake.pdf'
			})
		).rejects.toThrow(InvalidArgumentError)

		expect(() => storage.resolveSafePath('../../etc/passwd')).toThrow(InvalidArgumentError)

		const realPdf = Buffer.from('%PDF-1.4\n%test')
		const uploaded = await attachmentManager.upload(makeActor(), TICKET_ID, {
			buffer: realPdf,
			originalName: 'evidencia.pdf'
		})
		expect(uploaded.mimeType).toBe('application/pdf')
		expect(uploaded.storedPath.startsWith(`tickets/${TICKET_ID}/`)).toBe(true)

		ticketRepo.findAttachmentById.mockResolvedValue(uploaded)
		const downloaded = await attachmentManager.download(makeActor(), TICKET_ID, uploaded.id)
		expect(downloaded.buffer.equals(realPdf)).toBe(true)
	})

	it('decides pending approval and transitions ticket to OPEN', async () => {
		ticketRepo.findDetailById.mockResolvedValue({
			...makeTicketDto({ status: TicketStatusEnum.PENDING_APPROVAL }),
			approvals: [
				{
					id: APPROVAL_1_ID,
					ticketId: TICKET_ID,
					approverUserId: USER_BOSS_ID,
					approverUnidadId: null,
					status: TicketApprovalStatusEnum.PENDING,
					comment: null,
					decidedByUserId: null,
					decidedAt: null,
					createdAt: new Date(),
					updatedAt: new Date()
				}
			],
			comments: [],
			attachments: [],
			checklist: [],
			activities: []
		})

		const boss = makeActor({
			userId: USER_BOSS_ID,
			employeeId: EMP_BOSS_ID,
			userType: UserTypeEnum.STAFF,
			canApprove: true
		})

		const approved = await approver.approve(boss, TICKET_ID, { comment: 'Aprobado' })
		expect(approved.status).toBe(TicketStatusEnum.OPEN)
		expect(ticketRepo.save).toHaveBeenCalledWith(
			expect.objectContaining({ status: TicketStatusEnum.OPEN }),
			0,
			expect.anything(),
			expect.objectContaining({ approvalId: APPROVAL_1_ID, status: TicketApprovalStatusEnum.APPROVED })
		)
	})

	it('blocks creating tickets routed to own unit unless template allows it and actor has permission', async () => {
		const ownUnitAgent = makeActor({
			userId: USER_TECH_ID,
			employeeId: EMP_TECH_ID,
			userType: UserTypeEnum.STAFF,
			unidadId: UNIT_TI_OCC,
			accessibleUnidadIds: [UNIT_TI_OCC],
			canCreateForOwnUnit: false
		})

		// 1. Bloqueado porque template.allowSelfUnitCreation = false
		await expect(
			creator.run(ownUnitAgent, {
				templateId: TPL_PUBLIC_ID,
				title: 'Autocaso bloqueado',
				description: 'Dirigido a mi misma unidad'
			})
		).rejects.toThrow(TicketSelfUnitCreationForbiddenError)

		// 2. Bloqueado aunque plantilla lo permita si actor no tiene tickets:create-for-own-unit
		catalogRepo.findTemplateById.mockResolvedValue(makeTemplate({ allowSelfUnitCreation: true }))
		await expect(
			creator.run(ownUnitAgent, {
				templateId: TPL_PUBLIC_ID,
				title: 'Sin permiso',
				description: 'Dirigido a mi misma unidad'
			})
		).rejects.toThrow(TicketSelfUnitCreationForbiddenError)

		// 3. Permitido cuando plantilla lo permite AND actor tiene tickets:create-for-own-unit
		const created = await creator.run(
			{ ...ownUnitAgent, canCreateForOwnUnit: true },
			{
				templateId: TPL_PUBLIC_ID,
				title: 'Caso interno permitido',
				description: 'Con permiso y plantilla habilitada'
			}
		)
		expect(created.assignedUnidadId).toBe(UNIT_TI_OCC)
	})

	it('inherits category defaultUnidadId automatically when template has no defaultUnidadId', async () => {
		catalogRepo.findTemplateById.mockResolvedValue(
			makeTemplate({
				routingMode: TicketRoutingModeEnum.FIXED_UNIT,
				defaultUnidadId: null,
				allowSelfUnitCreation: false
			})
		)
		catalogRepo.findCategoryById.mockResolvedValue({
			id: CAT_1_ID,
			areaId: AREA_1_ID,
			name: 'Servicios Generales',
			description: null,
			defaultUnidadId: UNIT_SECURITY,
			isActive: true,
			sortOrder: 0,
			version: 0
		})
		catalogRepo.listRoutingRules.mockResolvedValue([])

		const agent = makeActor({
			userId: USER_TECH_ID,
			employeeId: EMP_TECH_ID,
			userType: UserTypeEnum.STAFF,
			unidadId: UNIT_TI_OCC,
			accessibleUnidadIds: [UNIT_TI_OCC],
			canCreateForOwnUnit: false
		})

		const created = await creator.run(agent, {
			templateId: TPL_PUBLIC_ID,
			title: 'Bombillo quemado',
			description: 'Reportado por soporte hacia otra unidad'
		})
		expect(created.assignedUnidadId).toBe(UNIT_SECURITY)
	})
})
