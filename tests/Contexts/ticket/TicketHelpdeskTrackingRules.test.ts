import { TicketUpdater } from '../../../src/Contexts/Ticket/Ticket/application/TicketUpdater'
import { TicketSlaPauser } from '../../../src/Contexts/Ticket/Ticket/application/TicketSlaPauser'
import { TicketChecklistManager } from '../../../src/Contexts/Ticket/Ticket/application/TicketChecklistManager'
import { TicketResolver } from '../../../src/Contexts/Ticket/Ticket/application/TicketResolver'
import {
	TicketPriorityEnum,
	TicketSlaStatusEnum,
	TicketStatusEnum,
	TicketTypeEnum
} from '../../../src/Contexts/Ticket/domain/TicketEnums'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import type { TicketActorContext, TicketDto } from '../../../src/Contexts/Ticket/Ticket/domain/entity/Ticket.dto'
import type { TicketRepository } from '../../../src/Contexts/Ticket/Ticket/domain/repository/TicketRepository'
import type { EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'

const TICKET_ID = '11111111-1111-4111-8111-111111111111'
const TPL_ID = '22222222-2222-4222-8222-222222222222'
const AREA_ID = '33333333-3333-4333-8333-333333333333'
const CAT_ID = '44444444-4444-4444-8444-444444444444'
const UNIT_TI_OCC = '55555555-5555-4555-8555-111111111111'
const UNIT_HD = '55555555-5555-4555-8555-222222222222'
const USER_HD = '66666666-6666-4666-8666-111111111111'
const USER_OTHER = '66666666-6666-4666-8666-222222222222'
const EMP_HD = '77777777-7777-4777-8777-111111111111'
const EMP_OTHER = '77777777-7777-4777-8777-222222222222'
const ITEM_ID = '88888888-8888-4888-8888-111111111111'

function makeHelpdeskActor(overrides: Partial<TicketActorContext> = {}): TicketActorContext {
	return {
		userId: USER_HD,
		employeeId: EMP_HD,
		roleId: '2',
		userType: UserTypeEnum.STAFF,
		unidadId: UNIT_HD,
		accessibleUnidadIds: [UNIT_HD],
		isAdmin: false,
		canReadList: true,
		canRead: true,
		canCreateOnBehalf: true,
		canCreateForOwnUnit: false,
		canClaim: false,
		canAssign: false,
		canUpdate: true,
		canRedirect: true,
		canResolve: false,
		canClose: false,
		canCancel: false,
		canApprove: false,
		canCommentInternal: true,
		canManageCrossUnit: true,
		...overrides
	}
}

function makeTicket(overrides: Partial<TicketDto> = {}): TicketDto {
	const now = new Date('2026-12-28T13:00:00.000Z')
	return {
		id: TICKET_ID,
		code: 'TK-2026-00050',
		parentTicketId: null,
		templateId: TPL_ID,
		areaId: AREA_ID,
		categoryId: CAT_ID,
		type: TicketTypeEnum.INCIDENT,
		priority: TicketPriorityEnum.LOW,
		status: TicketStatusEnum.OPEN,
		title: 'Monitor sin señal',
		description: 'Falla en puesto 4',
		reporterUserId: USER_OTHER,
		affectedEmployeeId: EMP_OTHER,
		assignedUnidadId: UNIT_TI_OCC,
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
		version: 1,
		createdAt: now,
		updatedAt: now,
		...overrides
	}
}

describe('Helpdesk N1 tracking restrictions (hardened tickets:update)', () => {
	let ticketRepo: jest.Mocked<TicketRepository>
	let employeeRepo: jest.Mocked<EmployeeRepository>

	beforeEach(() => {
		ticketRepo = {
			findById: jest.fn().mockResolvedValue(makeTicket()),
			save: jest.fn().mockImplementation(async dto => dto),
			updateChecklistItem: jest.fn().mockResolvedValue({
				id: ITEM_ID,
				ticketId: TICKET_ID,
				title: 'Check',
				isCompleted: true,
				completedByUserId: USER_HD,
				completedAt: new Date(),
				position: 0,
				createdAt: new Date(),
				updatedAt: new Date()
			})
		} as unknown as jest.Mocked<TicketRepository>
		employeeRepo = { findById: jest.fn() } as unknown as jest.Mocked<EmployeeRepository>
	})

	it('allows Helpdesk N1 (canUpdate + cross-unit) to edit descriptive fields but ignores priority change', async () => {
		const updater = new TicketUpdater({ ticketRepository: ticketRepo })
		const saved = await updater.run(makeHelpdeskActor(), TICKET_ID, {
			contactPhone: '0414-5550000',
			priority: TicketPriorityEnum.CRITICAL,
			version: 1
		})

		expect(saved.contactPhone).toBe('0414-5550000')
		expect(saved.priority).toBe(TicketPriorityEnum.LOW)
		expect(ticketRepo.save).toHaveBeenCalledWith(
			expect.objectContaining({ priority: TicketPriorityEnum.LOW, contactPhone: '0414-5550000' }),
			1,
			expect.objectContaining({ metadata: { updatedFields: ['contactPhone'] } })
		)
	})

	it('allows coordinator (canAssign) or resolver (canResolve) to change priority', async () => {
		const updater = new TicketUpdater({ ticketRepository: ticketRepo })
		const saved = await updater.run(makeHelpdeskActor({ canAssign: true }), TICKET_ID, {
			priority: TicketPriorityEnum.HIGH,
			version: 1
		})
		expect(saved.priority).toBe(TicketPriorityEnum.HIGH)
	})

	it('blocks Helpdesk N1 with only tickets:update from pausing/resuming SLA, toggling checklist or reopening others tickets', async () => {
		const hd = makeHelpdeskActor()
		const pauser = new TicketSlaPauser({ ticketRepository: ticketRepo })
		const checklist = new TicketChecklistManager({ ticketRepository: ticketRepo })
		const resolver = new TicketResolver({ ticketRepository: ticketRepo, employeeRepository: employeeRepo })

		await expect(pauser.pause(hd, TICKET_ID, { reason: 'Sin permiso SLA' })).rejects.toThrow(ForbiddenError)

		ticketRepo.findById.mockResolvedValue(makeTicket({ status: TicketStatusEnum.WAITING_USER }))
		await expect(pauser.resume(hd, TICKET_ID)).rejects.toThrow(ForbiddenError)

		await expect(checklist.toggle(hd, TICKET_ID, ITEM_ID, true)).rejects.toThrow(ForbiddenError)

		ticketRepo.findById.mockResolvedValue(makeTicket({ status: TicketStatusEnum.RESOLVED }))
		await expect(resolver.reopen(hd, TICKET_ID, { reason: 'Sin permiso reopen' })).rejects.toThrow(ForbiddenError)
	})
})
