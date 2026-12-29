import { TicketClaimer } from '../../../src/Contexts/Ticket/Ticket/application/TicketClaimer'
import {
	TicketPriorityEnum,
	TicketRoutingModeEnum,
	TicketSlaStatusEnum,
	TicketStatusEnum,
	TicketTypeEnum,
	TicketVisibilityScopeEnum
} from '../../../src/Contexts/Ticket/domain/TicketEnums'
import {
	TicketDoesNotExistError,
	TicketFirstContactResolutionForbiddenError,
	TicketInvalidStateTransitionError,
	TicketSelfClaimForbiddenError
} from '../../../src/Contexts/Ticket/Ticket/domain/errors/TicketErrors'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { OptimisticConcurrencyError } from '../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import type { TicketActorContext, TicketDto } from '../../../src/Contexts/Ticket/Ticket/domain/entity/Ticket.dto'
import type { TicketRepository } from '../../../src/Contexts/Ticket/Ticket/domain/repository/TicketRepository'
import type { TicketCatalogRepository } from '../../../src/Contexts/Ticket/Catalog/domain/repository/TicketCatalogRepository'
import type { TicketTemplateDto } from '../../../src/Contexts/Ticket/Catalog/domain/entity/TicketCatalog.dto'

const TICKET_ID = '11111111-1111-4111-8111-111111111111'
const TPL_ID = '22222222-2222-4222-8222-222222222222'
const AREA_ID = '33333333-3333-4333-8333-333333333333'
const CAT_ID = '44444444-4444-4444-8444-444444444444'
const UNIT_OCC = '55555555-5555-4555-8555-111111111111'
const UNIT_CCS = '55555555-5555-4555-8555-222222222222'
const USER_TECH = '66666666-6666-4666-8666-111111111111'
const USER_COORD = '66666666-6666-4666-8666-222222222222'
const USER_OTHER = '66666666-6666-4666-8666-333333333333'
const USER_REPORTER = '66666666-6666-4666-8666-444444444444'
const EMP_ID = '77777777-7777-4777-8777-111111111111'

function makeActor(overrides: Partial<TicketActorContext> = {}): TicketActorContext {
	return {
		userId: USER_TECH,
		employeeId: EMP_ID,
		roleId: '2',
		userType: UserTypeEnum.STAFF,
		unidadId: UNIT_OCC,
		accessibleUnidadIds: [UNIT_OCC],
		isAdmin: false,
		canReadList: true,
		canRead: true,
		canCreateOnBehalf: false,
		canCreateForOwnUnit: false,
		canClaim: true,
		canAssign: false,
		canUpdate: true,
		canRedirect: false,
		canResolve: true,
		canClose: false,
		canCancel: false,
		canApprove: false,
		canCommentInternal: true,
		canManageCrossUnit: false,
		...overrides
	}
}

function makeTicket(overrides: Partial<TicketDto> = {}): TicketDto {
	const now = new Date('2026-12-28T13:00:00.000Z')
	return {
		id: TICKET_ID,
		code: 'TK-2026-00010',
		parentTicketId: null,
		templateId: TPL_ID,
		areaId: AREA_ID,
		categoryId: CAT_ID,
		type: TicketTypeEnum.INCIDENT,
		priority: TicketPriorityEnum.HIGH,
		status: TicketStatusEnum.OPEN,
		title: 'Falla crítica de equipo',
		description: 'El equipo no inicia sesión',
		reporterUserId: USER_REPORTER,
		affectedEmployeeId: EMP_ID,
		assignedUnidadId: UNIT_OCC,
		assignedToUserId: null,
		locationId: null,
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
		version: 2,
		createdAt: now,
		updatedAt: now,
		...overrides
	}
}

function makeTemplate(overrides: Partial<TicketTemplateDto> = {}): TicketTemplateDto {
	return {
		id: TPL_ID,
		categoryId: CAT_ID,
		name: 'Incidente Crítico',
		description: null,
		type: TicketTypeEnum.INCIDENT,
		defaultPriority: TicketPriorityEnum.HIGH,
		firstResponseMinutes: 30,
		resolutionMinutes: 240,
		routingMode: TicketRoutingModeEnum.BY_REGION,
		defaultUnidadId: UNIT_OCC,
		allowFirstContactResolution: false,
		allowSelfClaim: false,
		allowSelfUnitCreation: false,
		requiresApproval: false,
		approverStrategy: null,
		approverUnidadId: null,
		approverUserId: null,
		visibilityScope: TicketVisibilityScopeEnum.ALL_USERS,
		allowedCreatorUnidadIds: [],
		requiresDevice: false,
		requiresLocation: false,
		formSchema: [],
		defaultChecklist: [],
		suggestedManualIds: [],
		suggestedKnownErrorIds: [],
		isActive: true,
		sortOrder: 0,
		version: 0,
		...overrides
	}
}

describe('TicketClaimer corner cases', () => {
	let ticketRepo: jest.Mocked<TicketRepository>
	let catalogRepo: jest.Mocked<TicketCatalogRepository>
	let eventBus: { publish: jest.Mock }
	let claimer: TicketClaimer

	beforeEach(() => {
		ticketRepo = {
			findById: jest.fn().mockResolvedValue(makeTicket()),
			save: jest.fn().mockImplementation(async dto => dto)
		} as unknown as jest.Mocked<TicketRepository>
		catalogRepo = {
			findTemplateById: jest.fn().mockResolvedValue(makeTemplate())
		} as unknown as jest.Mocked<TicketCatalogRepository>
		eventBus = { publish: jest.fn().mockResolvedValue(undefined) }

		claimer = new TicketClaimer({
			ticketRepository: ticketRepo,
			ticketCatalogRepository: catalogRepo,
			eventBus: eventBus as never
		})
	})

	it('throws ForbiddenError if actor lacks tickets:claim and is not Admin', async () => {
		await expect(claimer.run(makeActor({ canClaim: false }), TICKET_ID)).rejects.toThrow(ForbiddenError)
		expect(ticketRepo.findById).not.toHaveBeenCalled()
	})

	it('throws TicketDoesNotExistError when ticket is missing', async () => {
		ticketRepo.findById.mockResolvedValue(null)
		await expect(claimer.run(makeActor(), TICKET_ID)).rejects.toThrow(TicketDoesNotExistError)
	})

	it('throws OptimisticConcurrencyError when provided version does not match', async () => {
		await expect(claimer.run(makeActor(), TICKET_ID, 99)).rejects.toThrow(OptimisticConcurrencyError)
		expect(ticketRepo.save).not.toHaveBeenCalled()
	})

	it('blocks agent from claiming ticket when template has allowSelfClaim = false', async () => {
		await expect(claimer.run(makeActor(), TICKET_ID, 2)).rejects.toThrow(TicketSelfClaimForbiddenError)
		expect(ticketRepo.save).not.toHaveBeenCalled()
	})

	it('blocks cross-unit Helpdesk without canAssign even when FCR is true and allowSelfClaim is false', async () => {
		catalogRepo.findTemplateById.mockResolvedValue(
			makeTemplate({ allowFirstContactResolution: true, allowSelfClaim: false })
		)
		const helpdesk = makeActor({
			unidadId: UNIT_CCS,
			accessibleUnidadIds: [UNIT_CCS],
			canManageCrossUnit: true,
			canAssign: false
		})
		await expect(claimer.run(helpdesk, TICKET_ID, 2)).rejects.toThrow(TicketSelfClaimForbiddenError)
	})

	it('blocks cross-unit agent when FCR is false (even if allowSelfClaim is true)', async () => {
		catalogRepo.findTemplateById.mockResolvedValue(
			makeTemplate({ allowFirstContactResolution: false, allowSelfClaim: true })
		)
		const otherUnitAgent = makeActor({
			unidadId: UNIT_CCS,
			accessibleUnidadIds: [UNIT_CCS]
		})
		await expect(claimer.run(otherUnitAgent, TICKET_ID, 2)).rejects.toThrow(
			TicketFirstContactResolutionForbiddenError
		)
	})

	it('allows coordinator (canAssign = true) to claim when allowSelfClaim = false and publishes event', async () => {
		const coordinator = makeActor({ userId: USER_COORD, canAssign: true })
		const saved = await claimer.run(coordinator, TICKET_ID, 2)

		expect(saved.status).toBe(TicketStatusEnum.IN_PROGRESS)
		expect(saved.assignedToUserId).toBe(USER_COORD)
		expect(saved.version).toBe(3)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it('allows agent to claim when allowSelfClaim = true and rejects if already assigned to someone else', async () => {
		catalogRepo.findTemplateById.mockResolvedValue(makeTemplate({ allowSelfClaim: true }))
		const saved = await claimer.run(makeActor(), TICKET_ID, 2)
		expect(saved.assignedToUserId).toBe(USER_TECH)

		ticketRepo.findById.mockResolvedValue(makeTicket({ assignedToUserId: USER_OTHER }))
		await expect(claimer.run(makeActor(), TICKET_ID, 2)).rejects.toThrow(TicketInvalidStateTransitionError)
	})

	it('defaults allowSelfClaim to true for legacy template payloads where field is undefined', async () => {
		const legacyTpl = makeTemplate()
		delete (legacyTpl as Partial<TicketTemplateDto>).allowSelfClaim
		catalogRepo.findTemplateById.mockResolvedValue(legacyTpl)

		const saved = await claimer.run(makeActor(), TICKET_ID, 2)
		expect(saved.status).toBe(TicketStatusEnum.IN_PROGRESS)
	})

	it('allows idempotent re-claim by the same assigned user without changing version unexpectedly', async () => {
		catalogRepo.findTemplateById.mockResolvedValue(makeTemplate({ allowSelfClaim: true }))
		ticketRepo.findById.mockResolvedValue(
			makeTicket({ status: TicketStatusEnum.IN_PROGRESS, assignedToUserId: USER_TECH })
		)
		const saved = await claimer.run(makeActor(), TICKET_ID, 2)
		expect(saved.assignedToUserId).toBe(USER_TECH)
		expect(saved.status).toBe(TicketStatusEnum.IN_PROGRESS)
	})

	it('preserves WAITING_USER status when claimed so SLA pause is not accidentally cleared', async () => {
		catalogRepo.findTemplateById.mockResolvedValue(makeTemplate({ allowSelfClaim: true }))
		ticketRepo.findById.mockResolvedValue(
			makeTicket({ status: TicketStatusEnum.WAITING_USER, slaStatus: TicketSlaStatusEnum.PAUSED })
		)
		const saved = await claimer.run(makeActor(), TICKET_ID, 2)
		expect(saved.status).toBe(TicketStatusEnum.WAITING_USER)
		expect(saved.slaStatus).toBe(TicketSlaStatusEnum.PAUSED)
		expect(saved.assignedToUserId).toBe(USER_TECH)
	})
})
