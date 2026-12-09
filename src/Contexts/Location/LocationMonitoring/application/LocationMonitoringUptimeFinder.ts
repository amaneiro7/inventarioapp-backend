import { LocationId } from '../../Location/domain/valueObject/LocationId'
import type { MonitoringUptimeRepository } from '../../../Shared/domain/Monitoring/domain/repository/MonitoringUptumeRepository'
import type { UptimeSummaryDto } from '../../../Shared/domain/Monitoring/domain/entity/MonitoringUptime.dto'

export class LocationMonitoringUptimeFinder {
	private readonly locationMonitoringUptimeRepository: MonitoringUptimeRepository

	constructor({
		locationMonitoringUptimeRepository
	}: {
		locationMonitoringUptimeRepository: MonitoringUptimeRepository
	}) {
		this.locationMonitoringUptimeRepository = locationMonitoringUptimeRepository
	}

	async run({ locationId, from, to }: { locationId: string; from?: Date; to?: Date }): Promise<UptimeSummaryDto> {
		const validLocationId = new LocationId(locationId).value
		const endDate = to ?? new Date()
		const startDate = from ?? new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000)

		return this.locationMonitoringUptimeRepository.getUptimeSummary({
			targetId: validLocationId,
			from: startDate,
			to: endDate
		})
	}
}
