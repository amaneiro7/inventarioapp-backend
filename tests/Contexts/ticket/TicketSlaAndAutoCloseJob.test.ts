import { TicketSlaAndAutoCloseJob } from '../../../src/Contexts/Ticket/Ticket/application/TicketSlaAndAutoCloseJob'
import {
	TicketActivityTypeEnum,
	TicketPriorityEnum,
	TicketSlaStatusEnum,
	TicketStatusEnum,
	TicketTypeEnum
} from '../../../src/Contexts/Ticket/domain/TicketEnums'
import type { TicketDto } from '../../../src/Contexts/Ticket/Ticket/domain/entity/Ticket.dto'
import type { TicketRepository } from '../../../src/Contexts/Ticket/Ticket/domain/repository/TicketRepository'
import type { Logger } from '../../../src/Contexts/Shared/domain/Logger'
import type { NotificationMailer } from '../../../src/Contexts/Shared/domain/NotificationMailer'
import { config } from '../../../src/Contexts/Shared/infrastructure/config'

function makeTicket(overrides: Partial<TicketDto> = {}): TicketDto {
	const createdAt = new Date('2026-12-28T12:00:00.000Z') // Mon 08:00 VET
	return {
		id: '11111111-1111-4111-8111-111111111111',
		code: 'TK-2026-00001',
		parentTicketId: null,
		templateId: '22222222-2222-4222-8222-111111111111',
		areaId: '33333333-3333-4333-8333-111111111111',
		categoryId: '44444444-4444-4444-8444-111111111111',
		type: TicketTypeEnum.INCIDENT,
		priority: TicketPriorityEnum.MEDIUM,
		status: TicketStatusEnum.OPEN,
		title: 'Falla de red',
		description: 'Sin conexión en piso 3',
		reporterUserId: '55555555-5555-4555-8555-111111111111',
		affectedEmployeeId: '66666666-6666-4666-8666-111111111111',
		assignedUnidadId: '77777777-7777-4777-8777-111111111111',
		assignedToUserId: null,
		locationId: '88888888-8888-4888-8888-111111111111',
		locationDetail: null,
		contactPhone: null,
		deviceId: null,
		softwareId: null,
		knownErrorId: null,
		customFields: {},
		firstResponseDueAt: new Date('2026-12-28T13:00:00.000Z'),
		firstRespondedAt: null,
		resolutionDueAt: new Date('2026-12-28T16:00:00.000Z'), // 4h window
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
		createdAt,
		updatedAt: createdAt,
		...overrides
	}
}

describe('TicketSlaAndAutoCloseJob', () => {
	let ticketRepo: jest.Mocked<TicketRepository>
	let mailer: jest.Mocked<NotificationMailer>
	let logger: jest.Mocked<Logger>
	let job: TicketSlaAndAutoCloseJob
	const originalSmtpEmail = config.smtpEmail

	beforeEach(() => {
		config.smtpEmail = 'alerts@example.com'
		ticketRepo = {
			findActiveForSlaEvaluation: jest.fn().mockResolvedValue([]),
			findResolvedReadyForAutoClose: jest.fn().mockResolvedValue([]),
			save: jest.fn().mockImplementation(async dto => dto)
		} as unknown as jest.Mocked<TicketRepository>

		mailer = {
			send: jest.fn().mockResolvedValue({ sent: true })
		}
		logger = {
			info: jest.fn(),
			debug: jest.fn(),
			error: jest.fn()
		}
		job = new TicketSlaAndAutoCloseJob({
			ticketRepository: ticketRepo,
			notificationMailer: mailer,
			logger
		})
	})

	afterEach(() => {
		job.stop()
		config.smtpEmail = originalSmtpEmail
	})

	it('transitions tickets to AT_RISK and BREACHED and sends best-effort SLA breach alert', async () => {
		const atRiskTicket = makeTicket({
			id: 't-risk',
			code: 'TK-2026-00001',
			slaStatus: TicketSlaStatusEnum.ON_TRACK
		})
		const breachedTicket = makeTicket({
			id: 't-breach',
			code: 'TK-2026-00002',
			slaStatus: TicketSlaStatusEnum.AT_RISK,
			resolutionDueAt: new Date('2026-12-28T15:00:00.000Z')
		})
		ticketRepo.findActiveForSlaEvaluation.mockResolvedValue([atRiskTicket, breachedTicket])

		// 15:30Z -> 3.5h / 4h (87.5% -> AT_RISK) for t-risk; > 15:00Z (BREACHED) for t-breach
		const result = await job.runOnce(new Date('2026-12-28T15:30:00.000Z'))

		expect(result).toEqual({
			evaluatedSla: 2,
			transitionedToAtRisk: 1,
			transitionedToBreached: 1,
			autoClosed: 0,
			errors: 0
		})
		expect(ticketRepo.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: 't-risk', slaStatus: TicketSlaStatusEnum.AT_RISK, version: 2 }),
			1,
			expect.objectContaining({ actorUserId: null, activityType: TicketActivityTypeEnum.STATUS_CHANGED })
		)
		expect(ticketRepo.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: 't-breach', slaStatus: TicketSlaStatusEnum.BREACHED, version: 2 }),
			1,
			expect.objectContaining({ actorUserId: null, activityType: TicketActivityTypeEnum.SLA_BREACHED })
		)
		expect(mailer.send).toHaveBeenCalledTimes(1)
		expect(mailer.send).toHaveBeenCalledWith(
			expect.objectContaining({ to: 'alerts@example.com', subject: expect.stringContaining('TK-2026-00002') })
		)
	})

	it('is idempotent when SLA status has not changed', async () => {
		const unchanged = makeTicket({ slaStatus: TicketSlaStatusEnum.ON_TRACK })
		ticketRepo.findActiveForSlaEvaluation.mockResolvedValue([unchanged])

		const result = await job.runOnce(new Date('2026-12-28T13:00:00.000Z')) // 25% elapsed -> ON_TRACK
		expect(result.evaluatedSla).toBe(1)
		expect(result.transitionedToAtRisk).toBe(0)
		expect(result.transitionedToBreached).toBe(0)
		expect(ticketRepo.save).not.toHaveBeenCalled()
	})

	it('auto-closes RESOLVED tickets whose autoCloseAt has elapsed', async () => {
		const resolvedTicket = makeTicket({
			id: '11111111-1111-4111-8111-333333333333',
			code: 'TK-2026-00003',
			status: TicketStatusEnum.RESOLVED,
			resolvedAt: new Date('2026-12-24T12:00:00.000Z'),
			autoCloseAt: new Date('2026-12-28T12:00:00.000Z')
		})
		ticketRepo.findResolvedReadyForAutoClose.mockResolvedValue([resolvedTicket])

		const now = new Date('2026-12-28T15:00:00.000Z')
		const result = await job.runOnce(now)

		expect(result.autoClosed).toBe(1)
		expect(result.errors).toBe(0)
		expect(ticketRepo.save).toHaveBeenCalledWith(
			expect.objectContaining({
				id: '11111111-1111-4111-8111-333333333333',
				status: TicketStatusEnum.CLOSED,
				autoCloseAt: null,
				closedAt: now
			}),
			1,
			expect.objectContaining({ actorUserId: null, metadata: { autoClosed: true } })
		)
	})

	it('isolates per-ticket failures and continues processing the batch', async () => {
		const failingTicket = makeTicket({
			id: 't-fail',
			code: 'TK-2026-00004',
			resolutionDueAt: new Date('2026-12-28T13:00:00.000Z')
		})
		const okTicket = makeTicket({
			id: 't-ok',
			code: 'TK-2026-00005',
			resolutionDueAt: new Date('2026-12-28T13:00:00.000Z')
		})
		ticketRepo.findActiveForSlaEvaluation.mockResolvedValue([failingTicket, okTicket])
		ticketRepo.save
			.mockRejectedValueOnce(new Error('OptimisticConcurrencyError'))
			.mockImplementationOnce(async dto => dto)

		const result = await job.runOnce(new Date('2026-12-28T15:00:00.000Z'))

		expect(result.errors).toBe(1)
		expect(result.transitionedToBreached).toBe(1)
		expect(logger.error).toHaveBeenCalledTimes(1)
	})

	it('handles start/stop cleanly without leaving active timers', () => {
		const originalEnabled = config.ticketSlaJobEnabled
		config.ticketSlaJobEnabled = true
		try {
			job.start(60_000)
			job.stop()
			expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('Iniciado'))
			expect(logger.info).toHaveBeenCalledWith(expect.stringContaining('Detenido'))
		} finally {
			config.ticketSlaJobEnabled = originalEnabled
		}
	})
})
