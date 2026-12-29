import { TicketSlaStatusEnum } from './TicketEnums'

export interface BusinessHoursConfig {
	/** JS weekday numbers: 0 = Sunday, 1 = Monday ... 6 = Saturday */
	workDays: number[]
	startHour: number
	startMinute: number
	endHour: number
	endMinute: number
	/** Offset relative to UTC in minutes (America/Caracas = -240) */
	timezoneOffsetMinutes: number
	/** ISO dates YYYY-MM-DD in local timezone excluded from SLA */
	holidays: string[]
}

export const DEFAULT_BUSINESS_HOURS_CONFIG: BusinessHoursConfig = {
	workDays: [1, 2, 3, 4, 5],
	startHour: 8,
	startMinute: 0,
	endHour: 17,
	endMinute: 0,
	timezoneOffsetMinutes: -240,
	holidays: []
}

const MS_PER_MINUTE = 60_000

function toShiftedLocal(date: Date, offsetMinutes: number): Date {
	return new Date(date.getTime() + offsetMinutes * MS_PER_MINUTE)
}

function fromShiftedLocal(shifted: Date, offsetMinutes: number): Date {
	return new Date(shifted.getTime() - offsetMinutes * MS_PER_MINUTE)
}

function formatShiftedDateKey(shifted: Date): string {
	const year = shifted.getUTCFullYear()
	const month = String(shifted.getUTCMonth() + 1).padStart(2, '0')
	const day = String(shifted.getUTCDate()).padStart(2, '0')
	return `${year}-${month}-${day}`
}

function isWorkingDay(shifted: Date, workDaySet: Set<number>, holidaySet: Set<string>): boolean {
	return workDaySet.has(shifted.getUTCDay()) && !holidaySet.has(formatShiftedDateKey(shifted))
}

function dayStartShifted(shifted: Date, cfg: BusinessHoursConfig): Date {
	return new Date(
		Date.UTC(
			shifted.getUTCFullYear(),
			shifted.getUTCMonth(),
			shifted.getUTCDate(),
			cfg.startHour,
			cfg.startMinute,
			0,
			0
		)
	)
}

function dayEndShifted(shifted: Date, cfg: BusinessHoursConfig): Date {
	return new Date(
		Date.UTC(
			shifted.getUTCFullYear(),
			shifted.getUTCMonth(),
			shifted.getUTCDate(),
			cfg.endHour,
			cfg.endMinute,
			0,
			0
		)
	)
}

function nextWorkingDayStartShifted(
	shifted: Date,
	cfg: BusinessHoursConfig,
	workDaySet: Set<number>,
	holidaySet: Set<string>
): Date {
	const cursor = new Date(
		Date.UTC(
			shifted.getUTCFullYear(),
			shifted.getUTCMonth(),
			shifted.getUTCDate() + 1,
			cfg.startHour,
			cfg.startMinute,
			0,
			0
		)
	)
	let guard = 0
	while (!isWorkingDay(cursor, workDaySet, holidaySet) && guard < 3660) {
		cursor.setUTCDate(cursor.getUTCDate() + 1)
		guard += 1
	}
	return cursor
}

function validateConfig(cfg: BusinessHoursConfig): void {
	const startTotal = cfg.startHour * 60 + cfg.startMinute
	const endTotal = cfg.endHour * 60 + cfg.endMinute
	if (endTotal <= startTotal) {
		throw new Error('La hora de cierre laboral debe ser posterior a la hora de inicio.')
	}
	if (cfg.workDays.length === 0) {
		throw new Error('Debe configurarse al menos un día hábil.')
	}
}

export function addBusinessMinutes(
	startDate: Date,
	businessMinutes: number,
	config: BusinessHoursConfig = DEFAULT_BUSINESS_HOURS_CONFIG
): Date {
	validateConfig(config)
	if (businessMinutes <= 0) {
		return new Date(startDate.getTime())
	}

	const workDaySet = new Set(config.workDays)
	const holidaySet = new Set(config.holidays)

	let cursor = toShiftedLocal(startDate, config.timezoneOffsetMinutes)
	let remaining = businessMinutes
	let guard = 0

	while (remaining > 0 && guard < 10_000) {
		guard += 1
		if (!isWorkingDay(cursor, workDaySet, holidaySet)) {
			cursor = nextWorkingDayStartShifted(cursor, config, workDaySet, holidaySet)
			continue
		}

		const startOfDay = dayStartShifted(cursor, config)
		const endOfDay = dayEndShifted(cursor, config)

		if (cursor.getTime() < startOfDay.getTime()) {
			cursor = startOfDay
		} else if (cursor.getTime() >= endOfDay.getTime()) {
			cursor = nextWorkingDayStartShifted(cursor, config, workDaySet, holidaySet)
			continue
		}

		const availableMinutes = (endOfDay.getTime() - cursor.getTime()) / MS_PER_MINUTE
		if (remaining <= availableMinutes) {
			cursor = new Date(cursor.getTime() + remaining * MS_PER_MINUTE)
			remaining = 0
		} else {
			remaining -= availableMinutes
			cursor = nextWorkingDayStartShifted(cursor, config, workDaySet, holidaySet)
		}
	}

	return fromShiftedLocal(cursor, config.timezoneOffsetMinutes)
}

export function addBusinessDays(
	startDate: Date,
	businessDays: number,
	config: BusinessHoursConfig = DEFAULT_BUSINESS_HOURS_CONFIG
): Date {
	validateConfig(config)
	const minutesPerDay = config.endHour * 60 + config.endMinute - (config.startHour * 60 + config.startMinute)
	return addBusinessMinutes(startDate, Math.max(0, businessDays) * minutesPerDay, config)
}

export function diffBusinessMinutes(
	fromDate: Date,
	toDate: Date,
	config: BusinessHoursConfig = DEFAULT_BUSINESS_HOURS_CONFIG
): number {
	validateConfig(config)
	if (toDate.getTime() <= fromDate.getTime()) {
		return 0
	}

	const workDaySet = new Set(config.workDays)
	const holidaySet = new Set(config.holidays)

	let cursor = toShiftedLocal(fromDate, config.timezoneOffsetMinutes)
	const end = toShiftedLocal(toDate, config.timezoneOffsetMinutes)
	let accumulated = 0
	let guard = 0

	while (cursor.getTime() < end.getTime() && guard < 10_000) {
		guard += 1
		if (!isWorkingDay(cursor, workDaySet, holidaySet)) {
			cursor = nextWorkingDayStartShifted(cursor, config, workDaySet, holidaySet)
			continue
		}

		const startOfDay = dayStartShifted(cursor, config)
		const endOfDay = dayEndShifted(cursor, config)

		if (cursor.getTime() < startOfDay.getTime()) {
			cursor = startOfDay
			continue
		}
		if (cursor.getTime() >= endOfDay.getTime()) {
			cursor = nextWorkingDayStartShifted(cursor, config, workDaySet, holidaySet)
			continue
		}

		const windowEnd = Math.min(endOfDay.getTime(), end.getTime())
		accumulated += (windowEnd - cursor.getTime()) / MS_PER_MINUTE
		cursor = nextWorkingDayStartShifted(cursor, config, workDaySet, holidaySet)
	}

	return Math.round(accumulated)
}

export function computeSlaStatus({
	now,
	createdAt,
	resolutionDueAt,
	pausedAt,
	resolvedAt,
	atRiskThresholdRatio = 0.75
}: {
	now: Date
	createdAt: Date
	resolutionDueAt: Date | null
	pausedAt?: Date | null
	resolvedAt?: Date | null
	atRiskThresholdRatio?: number
}): TicketSlaStatusEnum {
	if (!resolutionDueAt) {
		return TicketSlaStatusEnum.ON_TRACK
	}
	if (resolvedAt) {
		return resolvedAt.getTime() <= resolutionDueAt.getTime()
			? TicketSlaStatusEnum.MET
			: TicketSlaStatusEnum.BREACHED
	}
	if (pausedAt) {
		return TicketSlaStatusEnum.PAUSED
	}
	if (now.getTime() > resolutionDueAt.getTime()) {
		return TicketSlaStatusEnum.BREACHED
	}

	const totalWindowMs = resolutionDueAt.getTime() - createdAt.getTime()
	if (totalWindowMs <= 0) {
		return TicketSlaStatusEnum.AT_RISK
	}

	const elapsedMs = now.getTime() - createdAt.getTime()
	if (elapsedMs / totalWindowMs >= atRiskThresholdRatio) {
		return TicketSlaStatusEnum.AT_RISK
	}

	return TicketSlaStatusEnum.ON_TRACK
}
