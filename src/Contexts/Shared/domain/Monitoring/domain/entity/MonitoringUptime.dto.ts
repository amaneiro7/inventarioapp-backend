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

export interface TopOutageTargetDto {
	targetId: string
	targetLabel: string
	outagesCount: number
	totalOfflineSeconds: number
	totalMonitoredSeconds: number
	uptimePercentage: number
}

export interface ActiveOutageDto {
	id: string
	targetId: string
	targetLabel: string
	startedAt: Date
	durationSeconds: number
}

export interface GlobalUptimeDashboardDto {
	from: Date
	to: Date
	globalUptimePercentage: number
	totalOnlineSeconds: number
	totalOfflineSeconds: number
	totalMonitoredSeconds: number
	totalOutages: number
	currentlyOfflineCount: number
	avgOutageDurationSeconds: number
	topTargetsWithMostOutages: TopOutageTargetDto[]
	activeOutages: ActiveOutageDto[]
}
