import { Ticket } from '../../../src/Contexts/Ticket/Ticket/domain/entity/Ticket'
import {
	TicketPriorityEnum,
	TicketSlaStatusEnum,
	TicketStatusEnum,
	TicketTypeEnum
} from '../../../src/Contexts/Ticket/domain/TicketEnums'
import { TicketCode } from '../../../src/Contexts/Ticket/Ticket/domain/valueObject/TicketCode'
import { TicketCsatRating } from '../../../src/Contexts/Ticket/Ticket/domain/valueObject/TicketCsatRating'
import { TicketTitle } from '../../../src/Contexts/Ticket/Ticket/domain/valueObject/TicketTitle'
import {
	TicketAssignedDomainEvent,
	TicketCreatedDomainEvent,
	TicketCsatSubmittedDomainEvent,
	TicketRedirectedDomainEvent,
	TicketResolvedDomainEvent,
	TicketStatusChangedDomainEvent
} from '../../../src/Contexts/Ticket/Ticket/domain/event/TicketEvents'
import {
	TicketFirstContactResolutionForbiddenError,
	TicketInvalidStateTransitionError,
	TicketSelfClaimForbiddenError
} from '../../../src/Contexts/Ticket/Ticket/domain/errors/TicketErrors'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'

const MONDAY_MORNING = new Date('2026-12-28T13:00:00.000Z') // Mon 09:00 VET (UTC-4)

const TPL_ID = '11111111-1111-4111-8111-111111111111'
const TPL_NET_ID = '11111111-1111-4111-8111-222222222222'
const AREA_ID = '22222222-2222-4222-8222-111111111111'
const AREA_NET_ID = '22222222-2222-4222-8222-222222222222'
const CAT_ID = '33333333-3333-4333-8333-111111111111'
const CAT_NET_ID = '33333333-3333-4333-8333-222222222222'
const USER_1_ID = '44444444-4444-4444-8444-111111111111'
const HELPDESK_1_ID = '44444444-4444-4444-8444-222222222222'
const TECH_1_ID = '44444444-4444-4444-8444-333333333333'
const EMP_1_ID = '55555555-5555-4555-8555-111111111111'
const UNIT_TI_OCC_ID = '66666666-6666-4666-8666-111111111111'
const UNIT_NET_ID = '66666666-6666-4666-8666-222222222222'

function buildTicket(overrides: Partial<Parameters<typeof Ticket.create>[0]> = {}) {
	return Ticket.create({
		code: 'TK-2026-00001',
		templateId: TPL_ID,
		areaId: AREA_ID,
		categoryId: CAT_ID,
		type: TicketTypeEnum.REQUEST,
		priority: TicketPriorityEnum.MEDIUM,
		title: 'Instalación de Microsoft Office',
		description: 'Requiero licencia de Office en mi equipo',
		reporterUserId: USER_1_ID,
		affectedEmployeeId: EMP_1_ID,
		assignedUnidadId: UNIT_TI_OCC_ID,
		requiresApproval: false,
		firstResponseMinutes: 60,
		resolutionMinutes: 480,
		now: MONDAY_MORNING,
		...overrides
	})
}

describe('Ticket AggregateRoot, Value Objects, Domain Events & SLA', () => {
	it('validates Ticket Value Objects strictly', () => {
		expect(() => new TicketCode('INVALID')).toThrow(InvalidArgumentError)
		expect(new TicketCode('TK-2026-00001').value).toBe('TK-2026-00001')
		expect(() => new TicketTitle('ab')).toThrow(InvalidArgumentError)
		expect(() => new TicketCsatRating(0)).toThrow(InvalidArgumentError)
		expect(() => new TicketCsatRating(6)).toThrow(InvalidArgumentError)
		expect(new TicketCsatRating(5).value).toBe(5)
	})

	it('creates OPEN ticket with business-hours SLA due dates and records TicketCreatedDomainEvent', () => {
		const ticket = buildTicket()
		const dto = ticket.toPrimitives()
		const events = ticket.pullDomainEvents()

		expect(dto.status).toBe(TicketStatusEnum.OPEN)
		expect(dto.slaStatus).toBe(TicketSlaStatusEnum.ON_TRACK)
		expect(dto.firstResponseDueAt).toEqual(new Date('2026-12-28T14:00:00.000Z'))
		expect(dto.resolutionDueAt).toEqual(new Date('2026-12-28T21:00:00.000Z'))
		expect(events).toHaveLength(1)
		expect(events[0]).toBeInstanceOf(TicketCreatedDomainEvent)
	})

	it('starts PENDING_APPROVAL without SLA until approved', () => {
		const ticket = buildTicket({ requiresApproval: true })
		ticket.pullDomainEvents()
		expect(ticket.status).toBe(TicketStatusEnum.PENDING_APPROVAL)
		expect(ticket.toPrimitives().resolutionDueAt).toBeNull()

		ticket.approve({ firstResponseMinutes: 60, resolutionMinutes: 480, now: MONDAY_MORNING })
		expect(ticket.status).toBe(TicketStatusEnum.OPEN)
		expect(ticket.toPrimitives().firstResponseDueAt).toEqual(new Date('2026-12-28T14:00:00.000Z'))
		expect(ticket.toPrimitives().resolutionDueAt).toEqual(new Date('2026-12-28T21:00:00.000Z'))
		expect(ticket.pullDomainEvents()[0]).toBeInstanceOf(TicketStatusChangedDomainEvent)
	})

	it('cancels ticket when approval is rejected', () => {
		const ticket = buildTicket({ requiresApproval: true })
		ticket.reject({ reason: 'Sin presupuesto', now: MONDAY_MORNING })
		expect(ticket.status).toBe(TicketStatusEnum.CANCELLED)
		expect(ticket.toPrimitives().cancellationReason).toBe('Sin presupuesto')
	})

	it('blocks Helpdesk claim outside assigned unit when allowFirstContactResolution is false', () => {
		const ticket = buildTicket()
		expect(() =>
			ticket.claim({
				actorUserId: HELPDESK_1_ID,
				actorInAssignedUnit: false,
				allowFirstContactResolution: false,
				isAdmin: false,
				canManageCrossUnit: false,
				now: MONDAY_MORNING
			})
		).toThrow(TicketFirstContactResolutionForbiddenError)
	})

	it('allows claim outside assigned unit when allowFirstContactResolution is true and flags FCR', () => {
		const ticket = buildTicket()
		ticket.pullDomainEvents()
		ticket.claim({
			actorUserId: HELPDESK_1_ID,
			actorInAssignedUnit: false,
			allowFirstContactResolution: true,
			isAdmin: false,
			canManageCrossUnit: false,
			now: MONDAY_MORNING
		})
		expect(ticket.status).toBe(TicketStatusEnum.IN_PROGRESS)
		expect(ticket.assignedToUserId).toBe(HELPDESK_1_ID)
		expect(ticket.toPrimitives().resolvedByFirstContact).toBe(true)
		expect(ticket.pullDomainEvents()[0]).toBeInstanceOf(TicketAssignedDomainEvent)
	})

	it('enforces allowSelfClaim corner cases (agent blocked, helpdesk cross-unit blocked without canAssign, coordinator & admin allowed)', () => {
		// 1. Agent inside assigned unit blocked when allowSelfClaim = false
		const t1 = buildTicket()
		expect(() =>
			t1.claim({
				actorUserId: TECH_1_ID,
				actorInAssignedUnit: true,
				allowFirstContactResolution: false,
				allowSelfClaim: false,
				isAdmin: false,
				canManageCrossUnit: false,
				canAssign: false,
				now: MONDAY_MORNING
			})
		).toThrow(TicketSelfClaimForbiddenError)

		// 2. Helpdesk with FCR + manageCrossUnit STILL blocked when allowSelfClaim = false and canAssign = false
		const t2 = buildTicket()
		expect(() =>
			t2.claim({
				actorUserId: HELPDESK_1_ID,
				actorInAssignedUnit: false,
				allowFirstContactResolution: true,
				allowSelfClaim: false,
				isAdmin: false,
				canManageCrossUnit: true,
				canAssign: false,
				now: MONDAY_MORNING
			})
		).toThrow(TicketSelfClaimForbiddenError)

		// 3. Coordinator with canAssign = true IS allowed
		const t3 = buildTicket()
		t3.claim({
			actorUserId: TECH_1_ID,
			actorInAssignedUnit: true,
			allowFirstContactResolution: false,
			allowSelfClaim: false,
			isAdmin: false,
			canManageCrossUnit: false,
			canAssign: true,
			now: MONDAY_MORNING
		})
		expect(t3.status).toBe(TicketStatusEnum.IN_PROGRESS)
		expect(t3.assignedToUserId).toBe(TECH_1_ID)

		// 4. Admin IS allowed even without canAssign
		const t4 = buildTicket()
		t4.claim({
			actorUserId: USER_1_ID,
			actorInAssignedUnit: false,
			allowFirstContactResolution: false,
			allowSelfClaim: false,
			isAdmin: true,
			canManageCrossUnit: false,
			canAssign: false,
			now: MONDAY_MORNING
		})
		expect(t4.status).toBe(TicketStatusEnum.IN_PROGRESS)
		expect(t4.assignedToUserId).toBe(USER_1_ID)
	})

	it('rejects claiming an already assigned ticket or non-claimable status', () => {
		const assigned = buildTicket()
		assigned.claim({
			actorUserId: TECH_1_ID,
			actorInAssignedUnit: true,
			allowFirstContactResolution: false,
			isAdmin: false,
			canManageCrossUnit: false,
			now: MONDAY_MORNING
		})
		expect(() =>
			assigned.claim({
				actorUserId: HELPDESK_1_ID,
				actorInAssignedUnit: true,
				allowFirstContactResolution: true,
				isAdmin: true,
				canManageCrossUnit: true,
				canAssign: true,
				now: MONDAY_MORNING
			})
		).toThrow(TicketInvalidStateTransitionError)

		const pending = buildTicket({ requiresApproval: true })
		expect(() =>
			pending.claim({
				actorUserId: TECH_1_ID,
				actorInAssignedUnit: true,
				allowFirstContactResolution: true,
				isAdmin: true,
				canManageCrossUnit: true,
				canAssign: true,
				now: MONDAY_MORNING
			})
		).toThrow(TicketInvalidStateTransitionError)
	})

	it('pauses SLA in WAITING_USER and shifts due dates forward on resume', () => {
		const ticket = buildTicket()
		ticket.claim({
			actorUserId: TECH_1_ID,
			actorInAssignedUnit: true,
			allowFirstContactResolution: false,
			isAdmin: false,
			canManageCrossUnit: false,
			now: new Date('2026-12-28T13:30:00.000Z')
		})

		ticket.pauseForUser({ now: new Date('2026-12-28T14:00:00.000Z') })
		expect(ticket.status).toBe(TicketStatusEnum.WAITING_USER)
		expect(ticket.toPrimitives().slaStatus).toBe(TicketSlaStatusEnum.PAUSED)

		const shifted = ticket.resumeFromUser({ now: new Date('2026-12-28T16:00:00.000Z') })
		expect(shifted).toBe(120)
		expect(ticket.status).toBe(TicketStatusEnum.IN_PROGRESS)
		expect(ticket.toPrimitives().slaPausedMinutes).toBe(120)
		expect(ticket.toPrimitives().resolutionDueAt).toEqual(new Date('2026-12-29T14:00:00.000Z'))
	})

	it('redirects ticket in-place keeping its TK code, clearing assigned technician and recording event', () => {
		const ticket = buildTicket()
		ticket.claim({
			actorUserId: TECH_1_ID,
			actorInAssignedUnit: true,
			allowFirstContactResolution: false,
			isAdmin: false,
			canManageCrossUnit: false,
			now: MONDAY_MORNING
		})
		ticket.pullDomainEvents()

		ticket.redirect({
			templateId: TPL_NET_ID,
			areaId: AREA_NET_ID,
			categoryId: CAT_NET_ID,
			type: TicketTypeEnum.INCIDENT,
			priority: TicketPriorityEnum.HIGH,
			assignedUnidadId: UNIT_NET_ID,
			firstResponseMinutes: 30,
			resolutionMinutes: 240,
			now: MONDAY_MORNING
		})

		const dto = ticket.toPrimitives()
		expect(dto.code).toBe('TK-2026-00001')
		expect(dto.status).toBe(TicketStatusEnum.OPEN)
		expect(dto.assignedUnidadId).toBe(UNIT_NET_ID)
		expect(dto.assignedToUserId).toBeNull()
		expect(dto.type).toBe(TicketTypeEnum.INCIDENT)
		expect(dto.priority).toBe(TicketPriorityEnum.HIGH)
		expect(ticket.pullDomainEvents()[0]).toBeInstanceOf(TicketRedirectedDomainEvent)
	})

	it('resolves with autoCloseAt (+3bd), csatExpiresAt (+5bd), enforces CSAT rules and records events', () => {
		const ticket = buildTicket()
		ticket.pullDomainEvents()
		ticket.resolve({ resolutionSummary: 'Office instalado', now: MONDAY_MORNING })
		const resolved = ticket.toPrimitives()

		expect(resolved.status).toBe(TicketStatusEnum.RESOLVED)
		expect(resolved.slaStatus).toBe(TicketSlaStatusEnum.MET)
		expect(resolved.autoCloseAt).toEqual(new Date('2026-12-31T13:00:00.000Z'))
		expect(resolved.csatExpiresAt).toEqual(new Date('2027-01-04T13:00:00.000Z'))
		expect(ticket.pullDomainEvents()[0]).toBeInstanceOf(TicketResolvedDomainEvent)

		expect(() => ticket.submitCsat({ rating: 5, now: new Date('2027-01-05T13:00:00.000Z') })).toThrow(
			TicketInvalidStateTransitionError
		)

		ticket.submitCsat({ rating: 5, comment: 'Excelente atención', now: new Date('2026-12-29T13:00:00.000Z') })
		expect(ticket.toPrimitives().csatRating).toBe(5)
		expect(ticket.pullDomainEvents()[0]).toBeInstanceOf(TicketCsatSubmittedDomainEvent)

		expect(() => ticket.submitCsat({ rating: 4, now: new Date('2026-12-29T14:00:00.000Z') })).toThrow(
			TicketInvalidStateTransitionError
		)

		ticket.reopen({ now: new Date('2026-12-29T15:00:00.000Z') })
		expect(ticket.status).toBe(TicketStatusEnum.OPEN)
		expect(ticket.toPrimitives().resolvedAt).toBeNull()
		expect(ticket.toPrimitives().autoCloseAt).toBeNull()

		ticket.resolve({ resolutionSummary: 'Reinstalado', now: new Date('2026-12-29T16:00:00.000Z') })
		ticket.close({ now: new Date('2026-12-29T17:00:00.000Z') })
		expect(ticket.status).toBe(TicketStatusEnum.CLOSED)
	})
})
