import { TicketDashboardService } from '../../../src/Contexts/Ticket/Ticket/application/TicketDashboardService'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import type {
	TicketActorContext,
	TicketDashboardMetricsDto
} from '../../../src/Contexts/Ticket/Ticket/domain/Ticket.dto'
import type { TicketRepository } from '../../../src/Contexts/Ticket/Ticket/domain/TicketRepository'

const UNIT_A = 'unit-a'
const UNIT_B = 'unit-b'

function makeActor(overrides: Partial<TicketActorContext> = {}): TicketActorContext {
	return {
		userId: 'user-1',
		employeeId: 'emp-1',
		roleId: '2',
		userType: UserTypeEnum.STAFF,
		unidadId: UNIT_A,
		accessibleUnidadIds: [UNIT_A],
		isAdmin: false,
		canReadList: true,
		canRead: true,
		canCreateOnBehalf: false,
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

const EMPTY_METRICS: TicketDashboardMetricsDto = {
	period: { from: null, to: null },
	totals: {
		total: 0,
		pendingApproval: 0,
		open: 0,
		inProgress: 0,
		waitingUser: 0,
		resolved: 0,
		closed: 0,
		cancelled: 0
	},
	sla: { onTrack: 0, atRisk: 0, breached: 0, paused: 0, met: 0, complianceRatePercent: 0 },
	csat: { responses: 0, averageRating: null, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } },
	fcr: { resolvedTotal: 0, resolvedByFirstContact: 0, fcrRatePercent: 0 },
	avgResolutionMinutes: null,
	byStatus: [],
	byPriority: [],
	byArea: [],
	byUnidad: [],
	topTemplates: []
}

describe('TicketDashboardService', () => {
	let ticketRepo: jest.Mocked<TicketRepository>
	let service: TicketDashboardService

	beforeEach(() => {
		ticketRepo = {
			getDashboardMetrics: jest.fn().mockResolvedValue(EMPTY_METRICS)
		} as unknown as jest.Mocked<TicketRepository>

		service = new TicketDashboardService({ ticketRepository: ticketRepo })
	})

	it('rejects invalid date formats and inverted ranges', async () => {
		await expect(service.getMetrics(makeActor(), { from: 'not-a-date' })).rejects.toThrow(InvalidArgumentError)
		await expect(service.getMetrics(makeActor(), { to: 'bad-date' })).rejects.toThrow(InvalidArgumentError)
		await expect(
			service.getMetrics(makeActor(), {
				from: '2026-12-30T00:00:00.000Z',
				to: '2026-12-01T00:00:00.000Z'
			})
		).rejects.toThrow(InvalidArgumentError)
	})

	it('blocks querying another unit without admin or cross-unit permission', async () => {
		await expect(service.getMetrics(makeActor(), { assignedUnidadId: UNIT_B })).rejects.toThrow(ForbiddenError)
		expect(ticketRepo.getDashboardMetrics).not.toHaveBeenCalled()
	})

	it('delegates to repository with effective accessibleUnidadIds', async () => {
		await service.getMetrics(makeActor(), {
			from: '2026-12-01T00:00:00.000Z',
			to: '2026-12-31T23:59:59.000Z',
			areaId: 'area-1',
			assignedUnidadId: UNIT_A
		})

		expect(ticketRepo.getDashboardMetrics).toHaveBeenCalledWith({
			from: new Date('2026-12-01T00:00:00.000Z'),
			to: new Date('2026-12-31T23:59:59.000Z'),
			areaId: 'area-1',
			assignedUnidadId: UNIT_A,
			accessibleUnidadIds: [UNIT_A],
			isAdmin: false,
			canManageCrossUnit: false
		})
	})

	it('allows cross-unit actor to query any unit', async () => {
		await service.getMetrics(makeActor({ canManageCrossUnit: true }), { assignedUnidadId: UNIT_B })
		expect(ticketRepo.getDashboardMetrics).toHaveBeenCalledWith(
			expect.objectContaining({ assignedUnidadId: UNIT_B, canManageCrossUnit: true })
		)
	})
})
