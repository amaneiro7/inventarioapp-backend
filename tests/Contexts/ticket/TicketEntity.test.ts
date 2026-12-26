import { Ticket } from '../../../src/Contexts/Ticket/Ticket/domain/Ticket'
import {
	TicketPriorityEnum,
	TicketSlaStatusEnum,
	TicketStatusEnum,
	TicketTypeEnum
} from '../../../src/Contexts/Ticket/domain/TicketEnums'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { ApiError } from '../../../src/Contexts/Shared/domain/errors/ApiError'

const MONDAY_MORNING = new Date('2026-12-28T13:00:00.000Z') // Mon 09:00 VET (UTC-4)

function buildTicket(overrides: Partial<Parameters<typeof Ticket.create>[0]> = {}) {
	return Ticket.create({
		code: 'TK-2026-00001',
		templateId: 'tpl-1',
		areaId: 'area-1',
		categoryId: 'cat-1',
		type: TicketTypeEnum.REQUEST,
		priority: TicketPriorityEnum.MEDIUM,
		title: 'Instalación de Microsoft Office',
		description: 'Requiero licencia de Office en mi equipo',
		reporterUserId: 'user-1',
		affectedEmployeeId: 'emp-1',
		assignedUnidadId: 'unit-ti-occ',
		requiresApproval: false,
		firstResponseMinutes: 60,
		resolutionMinutes: 480,
		now: MONDAY_MORNING,
		...overrides
	})
}

describe('Ticket entity state machine & SLA', () => {
	it('creates OPEN ticket with business-hours SLA due dates', () => {
		const ticket = buildTicket()
		const dto = ticket.toPrimitives()

		expect(dto.status).toBe(TicketStatusEnum.OPEN)
		expect(dto.slaStatus).toBe(TicketSlaStatusEnum.ON_TRACK)
		expect(dto.firstResponseDueAt).toEqual(new Date('2026-12-28T14:00:00.000Z')) // Mon 10:00 VET
		expect(dto.resolutionDueAt).toEqual(new Date('2026-12-28T21:00:00.000Z')) // Mon 17:00 VET
	})

	it('starts PENDING_APPROVAL without SLA until approved', () => {
		const ticket = buildTicket({ requiresApproval: true })
		expect(ticket.status).toBe(TicketStatusEnum.PENDING_APPROVAL)
		expect(ticket.toPrimitives().resolutionDueAt).toBeNull()

		ticket.approve({ firstResponseMinutes: 60, resolutionMinutes: 480, now: MONDAY_MORNING })
		expect(ticket.status).toBe(TicketStatusEnum.OPEN)
		expect(ticket.toPrimitives().firstResponseDueAt).toEqual(new Date('2026-12-28T14:00:00.000Z'))
		expect(ticket.toPrimitives().resolutionDueAt).toEqual(new Date('2026-12-28T21:00:00.000Z'))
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
				actorUserId: 'helpdesk-1',
				actorInAssignedUnit: false,
				allowFirstContactResolution: false,
				isAdmin: false,
				canManageCrossUnit: false,
				now: MONDAY_MORNING
			})
		).toThrow(ForbiddenError)
	})

	it('allows claim outside assigned unit when allowFirstContactResolution is true and flags FCR', () => {
		const ticket = buildTicket()
		ticket.claim({
			actorUserId: 'helpdesk-1',
			actorInAssignedUnit: false,
			allowFirstContactResolution: true,
			isAdmin: false,
			canManageCrossUnit: false,
			now: MONDAY_MORNING
		})
		expect(ticket.status).toBe(TicketStatusEnum.IN_PROGRESS)
		expect(ticket.assignedToUserId).toBe('helpdesk-1')
		expect(ticket.toPrimitives().resolvedByFirstContact).toBe(true)
	})

	it('pauses SLA in WAITING_USER and shifts due dates forward on resume', () => {
		const ticket = buildTicket()
		ticket.claim({
			actorUserId: 'tech-1',
			actorInAssignedUnit: true,
			allowFirstContactResolution: false,
			isAdmin: false,
			canManageCrossUnit: false,
			now: new Date('2026-12-28T13:30:00.000Z') // Mon 09:30 VET
		})

		const pauseAt = new Date('2026-12-28T14:00:00.000Z') // Mon 10:00 VET
		ticket.pauseForUser({ now: pauseAt })
		expect(ticket.status).toBe(TicketStatusEnum.WAITING_USER)
		expect(ticket.toPrimitives().slaStatus).toBe(TicketSlaStatusEnum.PAUSED)

		const resumeAt = new Date('2026-12-28T16:00:00.000Z') // Mon 12:00 VET (+120 min)
		const shifted = ticket.resumeFromUser({ now: resumeAt })
		expect(shifted).toBe(120)
		expect(ticket.status).toBe(TicketStatusEnum.IN_PROGRESS)
		expect(ticket.toPrimitives().slaPausedMinutes).toBe(120)
		// Original Mon 17:00 VET + 120 min -> Tue 10:00 VET (14:00Z)
		expect(ticket.toPrimitives().resolutionDueAt).toEqual(new Date('2026-12-29T14:00:00.000Z'))
	})

	it('redirects ticket in-place keeping its TK code and clearing assigned technician', () => {
		const ticket = buildTicket()
		ticket.claim({
			actorUserId: 'tech-1',
			actorInAssignedUnit: true,
			allowFirstContactResolution: false,
			isAdmin: false,
			canManageCrossUnit: false,
			now: MONDAY_MORNING
		})

		ticket.redirect({
			templateId: 'tpl-net',
			areaId: 'area-net',
			categoryId: 'cat-net',
			type: TicketTypeEnum.INCIDENT,
			priority: TicketPriorityEnum.HIGH,
			assignedUnidadId: 'unit-net',
			firstResponseMinutes: 30,
			resolutionMinutes: 240,
			now: MONDAY_MORNING
		})

		const dto = ticket.toPrimitives()
		expect(dto.code).toBe('TK-2026-00001')
		expect(dto.status).toBe(TicketStatusEnum.OPEN)
		expect(dto.assignedUnidadId).toBe('unit-net')
		expect(dto.assignedToUserId).toBeNull()
		expect(dto.type).toBe(TicketTypeEnum.INCIDENT)
		expect(dto.priority).toBe(TicketPriorityEnum.HIGH)
	})

	it('resolves with autoCloseAt (+3bd), csatExpiresAt (+5bd), enforces CSAT rules and allows reopen/close', () => {
		const ticket = buildTicket()
		ticket.resolve({ resolutionSummary: 'Office instalado', now: MONDAY_MORNING })
		const resolved = ticket.toPrimitives()

		expect(resolved.status).toBe(TicketStatusEnum.RESOLVED)
		expect(resolved.slaStatus).toBe(TicketSlaStatusEnum.MET)
		expect(resolved.autoCloseAt).toEqual(new Date('2026-12-31T13:00:00.000Z')) // Thu 09:00 VET
		expect(resolved.csatExpiresAt).toEqual(new Date('2027-01-04T13:00:00.000Z')) // Mon 09:00 VET

		// Expired CSAT rejected
		expect(() => ticket.submitCsat({ rating: 5, now: new Date('2027-01-05T13:00:00.000Z') })).toThrow(ApiError)

		// Valid CSAT accepted once
		ticket.submitCsat({ rating: 5, comment: 'Excelente atención', now: new Date('2026-12-29T13:00:00.000Z') })
		expect(ticket.toPrimitives().csatRating).toBe(5)

		// Duplicate CSAT rejected
		expect(() => ticket.submitCsat({ rating: 4, now: new Date('2026-12-29T14:00:00.000Z') })).toThrow(ApiError)

		// Reopen clears resolution timestamps
		ticket.reopen({ now: new Date('2026-12-29T15:00:00.000Z') })
		expect(ticket.status).toBe(TicketStatusEnum.OPEN)
		expect(ticket.toPrimitives().resolvedAt).toBeNull()
		expect(ticket.toPrimitives().autoCloseAt).toBeNull()

		// Resolve again and close
		ticket.resolve({ resolutionSummary: 'Reinstalado', now: new Date('2026-12-29T16:00:00.000Z') })
		ticket.close({ now: new Date('2026-12-29T17:00:00.000Z') })
		expect(ticket.status).toBe(TicketStatusEnum.CLOSED)
	})
})
