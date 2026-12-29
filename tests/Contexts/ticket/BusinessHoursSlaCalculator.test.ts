import {
	addBusinessDays,
	addBusinessMinutes,
	computeSlaStatus,
	DEFAULT_BUSINESS_HOURS_CONFIG,
	diffBusinessMinutes,
	type BusinessHoursConfig
} from '../../../src/Contexts/Ticket/domain/BusinessHoursSlaCalculator'
import { TicketSlaStatusEnum } from '../../../src/Contexts/Ticket/domain/TicketEnums'

describe('BusinessHoursSlaCalculator', () => {
	// America/Caracas = UTC-4, so 16:30 VET = 20:30 UTC, 08:30 VET = 12:30 UTC
	it('skips weekends when adding business minutes', () => {
		// Friday 2026-12-25 16:30 VET (20:30 UTC) + 60 min -> Monday 2026-12-28 08:30 VET (12:30 UTC)
		const fridayLate = new Date('2026-12-25T20:30:00.000Z')
		const due = addBusinessMinutes(fridayLate, 60, DEFAULT_BUSINESS_HOURS_CONFIG)
		expect(due.toISOString()).toBe('2026-12-28T12:30:00.000Z')
	})

	it('skips configured holidays and shifts start time before opening hours', () => {
		const cfg: BusinessHoursConfig = {
			...DEFAULT_BUSINESS_HOURS_CONFIG,
			holidays: ['2026-12-28']
		}
		// Friday 2026-12-25 16:30 VET + 60 min, skipping Sat, Sun and Mon 2026-12-28 -> Tue 2026-12-29 08:30 VET
		const fridayLate = new Date('2026-12-25T20:30:00.000Z')
		expect(addBusinessMinutes(fridayLate, 60, cfg).toISOString()).toBe('2026-12-29T12:30:00.000Z')

		// Early start Tuesday 2026-12-29 06:00 VET (10:00 UTC) + 90 min -> 09:30 VET (13:30 UTC)
		const beforeOpen = new Date('2026-12-29T10:00:00.000Z')
		expect(addBusinessMinutes(beforeOpen, 90, cfg).toISOString()).toBe('2026-12-29T13:30:00.000Z')
	})

	it('adds business days and computes diffBusinessMinutes across weekends', () => {
		// Monday 2026-12-28 09:00 VET + 2 business days -> Wednesday 2026-12-30 09:00 VET
		const mon = new Date('2026-12-28T13:00:00.000Z')
		expect(addBusinessDays(mon, 2, DEFAULT_BUSINESS_HOURS_CONFIG).toISOString()).toBe('2026-12-30T13:00:00.000Z')

		// Friday 2026-12-25 16:00 VET -> Monday 2026-12-28 09:30 VET = 60 + 90 = 150 business min
		const fri = new Date('2026-12-25T20:00:00.000Z')
		const monMorning = new Date('2026-12-28T13:30:00.000Z')
		expect(diffBusinessMinutes(fri, monMorning, DEFAULT_BUSINESS_HOURS_CONFIG)).toBe(150)
		expect(diffBusinessMinutes(monMorning, fri, DEFAULT_BUSINESS_HOURS_CONFIG)).toBe(0)
	})

	it('computes ON_TRACK, AT_RISK, BREACHED, PAUSED and MET statuses', () => {
		const createdAt = new Date('2026-12-28T12:00:00.000Z')
		const dueAt = new Date('2026-12-28T16:00:00.000Z')

		expect(computeSlaStatus({ now: new Date('2026-12-28T13:00:00.000Z'), createdAt, resolutionDueAt: dueAt })).toBe(
			TicketSlaStatusEnum.ON_TRACK
		)
		expect(computeSlaStatus({ now: new Date('2026-12-28T15:30:00.000Z'), createdAt, resolutionDueAt: dueAt })).toBe(
			TicketSlaStatusEnum.AT_RISK
		)
		expect(computeSlaStatus({ now: new Date('2026-12-28T16:05:00.000Z'), createdAt, resolutionDueAt: dueAt })).toBe(
			TicketSlaStatusEnum.BREACHED
		)
		expect(
			computeSlaStatus({
				now: new Date('2026-12-28T16:05:00.000Z'),
				createdAt,
				resolutionDueAt: dueAt,
				pausedAt: new Date('2026-12-28T14:00:00.000Z')
			})
		).toBe(TicketSlaStatusEnum.PAUSED)
		expect(
			computeSlaStatus({
				now: new Date('2026-12-28T18:00:00.000Z'),
				createdAt,
				resolutionDueAt: dueAt,
				resolvedAt: new Date('2026-12-28T15:00:00.000Z')
			})
		).toBe(TicketSlaStatusEnum.MET)
	})
})
