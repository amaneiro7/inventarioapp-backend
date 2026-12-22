import type {
	GlobalUptimeDashboardDto,
	UptimeCloseReason,
	UptimeSummaryDto,
	UptimeTransition
} from '../entity/MonitoringUptime.dto'

export abstract class MonitoringUptimeRepository {
	abstract recordTransitionsBatch(transitions: UptimeTransition[]): Promise<void>
	abstract closeAllOpen(params: { reason: UptimeCloseReason; endedAt?: Date }): Promise<void>
	abstract recoverStaleOpenIntervals(): Promise<void>
	abstract getUptimeSummary(params: { targetId: string; from: Date; to: Date }): Promise<UptimeSummaryDto>
	abstract getGlobalDashboard(params: { from: Date; to: Date }): Promise<GlobalUptimeDashboardDto>
}
