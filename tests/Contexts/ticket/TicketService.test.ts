import * as os from 'node:os'
import * as path from 'node:path'
import * as fs from 'node:fs/promises'
import { TicketService } from '../../../src/Contexts/Ticket/Ticket/application/TicketService'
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
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import type {
	TicketActorContext,
	TicketDetailDto,
	TicketDto
} from '../../../src/Contexts/Ticket/Ticket/domain/Ticket.dto'
import type { TicketRepository } from '../../../src/Contexts/Ticket/Ticket/domain/TicketRepository'
import type { TicketCatalogRepository } from '../../../src/Contexts/Ticket/Catalog/domain/TicketCatalogRepository'
import type { TicketTemplateDto } from '../../../src/Contexts/Ticket/Catalog/domain/TicketCatalog.dto'
import type { EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'

const TICKET_ID = '11111111-1111-4111-8111-111111111111'
const TPL_PUBLIC_ID = '22222222-2222-4222-8222-222222222222'
const TPL_RESTRICTED_ID = '33333333-3333-4333-8333-333333333333'
const UNIT_TI_OCC = '44444444-4444-4444-8444-444444444444'
const UNIT_SECURITY = '55555555-5555-4555-8555-555555555555'
const UNIT_PORTAL = '66666666-6666-4666-8666-666666666666'

function makeActor(overrides: Partial<TicketActorContext> = {}): TicketActorContext {
	return {
		userId: 'user-portal',
		employeeId: 'emp-portal',
		roleId: '8',
		userType: UserTypeEnum.PORTAL,
		unidadId: UNIT_PORTAL,
		accessibleUnidadIds: [UNIT_PORTAL],
		isAdmin: false,
		canReadList: false,
		canRead: false,
		canCreateOnBehalf: false,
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
		categoryId: 'cat-1',
		name: 'Falla de PC',
		description: null,
		type: TicketTypeEnum.INCIDENT,
		defaultPriority: TicketPriorityEnum.MEDIUM,
		firstResponseMinutes: 60,
		resolutionMinutes: 480,
		routingMode: TicketRoutingModeEnum.BY_REGION,
		defaultUnidadId: UNIT_TI_OCC,
		allowFirstContactResolution: false,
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
		areaId: 'area-1',
		categoryId: 'cat-1',
		type: TicketTypeEnum.INCIDENT,
		priority: TicketPriorityEnum.MEDIUM,
		status: TicketStatusEnum.OPEN,
		title: 'No enciende el monitor',
		description: 'Al llegar en la mañana no daba señal',
		reporterUserId: 'user-portal',
		affectedEmployeeId: 'emp-portal',
		assignedUnidadId: UNIT_TI_OCC,
		assignedToUserId: null,
		locationId: 'loc-1',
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

describe('TicketService & LocalTicketAttachmentStorageService', () => {
	let ticketRepo: jest.Mocked<TicketRepository>
	let catalogRepo: jest.Mocked<TicketCatalogRepository>
	let employeeRepo: jest.Mocked<EmployeeRepository>
	let storage: LocalTicketAttachmentStorageService
	let tmpDir: string
	let service: TicketService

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
								id: 'apr-1',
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
									authorUserId: 'tech-1',
									body: 'Público',
									isInternal: false,
									createdAt: new Date(),
									updatedAt: new Date()
								},
								{
									id: 'c-int',
									ticketId: TICKET_ID,
									authorUserId: 'tech-1',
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
									authorUserId: 'tech-1',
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
				id: 'cat-1',
				areaId: 'area-1',
				name: 'Hardware',
				description: null,
				isActive: true,
				sortOrder: 0,
				version: 0
			}),
			listRoutingRules: jest.fn().mockResolvedValue([
				{
					id: 'rule-1',
					areaId: 'area-1',
					templateId: null,
					regionId: 'reg-occ',
					administrativeRegionId: null,
					targetUnidadId: UNIT_TI_OCC,
					priority: 1,
					isActive: true
				}
			]),
			findLocationGeoContext: jest.fn().mockResolvedValue({
				locationId: 'loc-1',
				regionId: 'reg-occ',
				administrativeRegionId: null
			})
		} as unknown as jest.Mocked<TicketCatalogRepository>

		employeeRepo = {
			findById: jest.fn().mockResolvedValue({
				id: 'emp-portal',
				unidadId: UNIT_PORTAL,
				locationId: 'loc-1',
				email: 'portal@example.com'
			})
		} as unknown as jest.Mocked<EmployeeRepository>

		service = new TicketService({
			ticketRepository: ticketRepo,
			ticketCatalogRepository: catalogRepo,
			ticketAttachmentStorageService: storage,
			employeeRepository: employeeRepo,
			notificationMailer: { send: jest.fn().mockResolvedValue({ sent: false, reason: 'DISABLED' }) }
		})
	})

	afterEach(async () => {
		await fs.rm(tmpDir, { recursive: true, force: true })
	})

	it('creates self-service ticket and routes by location region', async () => {
		const created = await service.create(makeActor(), {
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
			service.create(makeActor(), {
				templateId: TPL_PUBLIC_ID,
				title: 'Caso ajeno',
				description: 'Para otro empleado',
				affectedEmployeeId: 'emp-other'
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

		// Portal user blocked
		await expect(
			service.create(makeActor(), {
				templateId: TPL_RESTRICTED_ID,
				title: 'Alta de usuario',
				description: 'Nuevo ingreso'
			})
		).rejects.toThrow(ForbiddenError)

		// Security user allowed
		const created = await service.create(
			makeActor({
				userId: 'user-sec',
				employeeId: 'emp-sec',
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
		const portalDetail = await service.getDetail(makeActor(), TICKET_ID)
		expect(portalDetail.comments).toHaveLength(1)
		expect(portalDetail.comments[0].isInternal).toBe(false)

		const techDetail = await service.getDetail(
			makeActor({
				userId: 'tech-1',
				employeeId: 'emp-tech',
				canReadList: true,
				canCommentInternal: true,
				unidadId: UNIT_TI_OCC,
				accessibleUnidadIds: [UNIT_TI_OCC]
			}),
			TICKET_ID
		)
		expect(techDetail.comments).toHaveLength(2)

		await expect(
			service.addComment(makeActor(), TICKET_ID, { body: 'Intento interno', isInternal: true })
		).rejects.toThrow(ForbiddenError)
	})

	it('cancels original ticket and creates linked cloned ticket on cancelAndClone', async () => {
		const tech = makeActor({
			userId: 'tech-1',
			employeeId: 'emp-tech',
			userType: UserTypeEnum.STAFF,
			unidadId: UNIT_TI_OCC,
			accessibleUnidadIds: [UNIT_TI_OCC],
			canRedirect: true,
			canCreateOnBehalf: true
		})

		const result = await service.cancelAndClone(tech, TICKET_ID, {
			templateId: TPL_PUBLIC_ID,
			reason: 'Plantilla incorrecta'
		})

		expect(result.cancelledTicket.status).toBe(TicketStatusEnum.CANCELLED)
		expect(result.clonedTicket.parentTicketId).toBe(TICKET_ID)
		expect(result.clonedTicket.code).toBe('TK-2026-00002')
	})

	it('validates magic bytes and blocks path traversal on attachments', async () => {
		const fakePdf = Buffer.from('NOT_A_REAL_PDF_FILE')
		await expect(
			service.uploadAttachment(makeActor(), TICKET_ID, {
				buffer: fakePdf,
				originalName: 'fake.pdf'
			})
		).rejects.toThrow(InvalidArgumentError)

		expect(() => storage.resolveSafePath('../../etc/passwd')).toThrow(InvalidArgumentError)

		const realPdf = Buffer.from('%PDF-1.4\n%test')
		const uploaded = await service.uploadAttachment(makeActor(), TICKET_ID, {
			buffer: realPdf,
			originalName: 'evidencia.pdf'
		})
		expect(uploaded.mimeType).toBe('application/pdf')
		expect(uploaded.storedPath.startsWith(`tickets/${TICKET_ID}/`)).toBe(true)

		// Verify download reads real bytes
		ticketRepo.findAttachmentById.mockResolvedValue(uploaded)
		const downloaded = await service.downloadAttachment(makeActor(), TICKET_ID, uploaded.id)
		expect(downloaded.buffer.equals(realPdf)).toBe(true)
	})

	it('decides pending approval and transitions ticket to OPEN', async () => {
		ticketRepo.findDetailById.mockResolvedValue({
			...makeTicketDto({ status: TicketStatusEnum.PENDING_APPROVAL }),
			approvals: [
				{
					id: 'apr-1',
					ticketId: TICKET_ID,
					approverUserId: 'boss-1',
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
			userId: 'boss-1',
			employeeId: 'emp-boss',
			userType: UserTypeEnum.STAFF,
			canApprove: true
		})

		const approved = await service.approve(boss, TICKET_ID, { comment: 'Aprobado' })
		expect(approved.status).toBe(TicketStatusEnum.OPEN)
		expect(ticketRepo.save).toHaveBeenCalledWith(
			expect.objectContaining({ status: TicketStatusEnum.OPEN }),
			0,
			expect.anything(),
			expect.objectContaining({ approvalId: 'apr-1', status: TicketApprovalStatusEnum.APPROVED })
		)
	})
})
