import type { MonitoringUptimeRepository } from '../../../Shared/domain/Monitoring/domain/repository/MonitoringUptimeRepository'
import type { GlobalUptimeDashboardDto } from '../../../Shared/domain/Monitoring/domain/entity/MonitoringUptime.dto'

export class DeviceMonitoringUptimeDashboard {
	private readonly deviceMonitoringUptimeRepository: MonitoringUptimeRepository

	constructor({
		deviceMonitoringUptimeRepository
	}: {
		deviceMonitoringUptimeRepository: MonitoringUptimeRepository
	}) {
		this.deviceMonitoringUptimeRepository = deviceMonitoringUptimeRepository
	}

	async run({ from, to }: { from?: Date; to?: Date } = {}): Promise<GlobalUptimeDashboardDto> {
		const endDate = to ?? new Date()
		const startDate = from ?? new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000)

		return this.deviceMonitoringUptimeRepository.getGlobalDashboard({
			from: startDate,
			to: endDate
		})
	}
}
