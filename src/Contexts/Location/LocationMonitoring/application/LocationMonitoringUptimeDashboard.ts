import type { MonitoringUptimeRepository } from '../../../Shared/domain/Monitoring/domain/repository/MonitoringUptimeRepository'
import type { GlobalUptimeDashboardDto } from '../../../Shared/domain/Monitoring/domain/entity/MonitoringUptime.dto'

export class LocationMonitoringUptimeDashboard {
	private readonly locationMonitoringUptimeRepository: MonitoringUptimeRepository

	constructor({
		locationMonitoringUptimeRepository
	}: {
		locationMonitoringUptimeRepository: MonitoringUptimeRepository
	}) {
		this.locationMonitoringUptimeRepository = locationMonitoringUptimeRepository
	}

	async run({ from, to }: { from?: Date; to?: Date } = {}): Promise<GlobalUptimeDashboardDto> {
		const endDate = to ?? new Date()
		const startDate = from ?? new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000)

		return this.locationMonitoringUptimeRepository.getGlobalDashboard({
			from: startDate,
			to: endDate
		})
	}
}
