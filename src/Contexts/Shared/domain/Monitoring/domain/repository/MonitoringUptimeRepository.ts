import { MonitoringStatuses } from '../value-object/MonitoringStatus'

export type UptimeCloseReason = 'status_change' | 'schedule_end' | 'worker_shutdown' | 'stale_recovery'

export interface UptimeTransition {
	targetId: string
	previousStatus: MonitoringStatuses
	newStatus: MonitoringStatuses
	changedAt: Date
}

export interface UptimeIntervalDto {
	id: string
	status: MonitoringStatuses
	startedAt: Date
	endedAt: Date | null
	durationSeconds: number | null
	closeReason: UptimeCloseReason | null
}

export interface UptimeSummaryDto {
	targetId: string
	from: Date
	to: Date
	uptimePercentage: number
	totalOnlineSeconds: number
	totalOfflineSeconds: number
	totalMonitoredSeconds: number
	outagesCount: number
	outages: UptimeIntervalDto[]
}

export abstract class MonitoringUptimeRepository {
	abstract recordTransitionsBatch(transitions: UptimeTransition[]): Promise<void>
	abstract closeAllOpen(params: { reason: UptimeCloseReason; endedAt?: Date }): Promise<void>
	abstract recoverStaleOpenIntervals(): Promise<void>
	abstract getUptimeSummary(params: { targetId: string; from: Date; to: Date }): Promise<UptimeSummaryDto>
}
