import { LocationId } from '../../Location/domain/valueObject/LocationId'
import type {
	MonitoringUptimeRepository,
	UptimeSummaryDto
} from '../../../Shared/domain/Monitoring/domain/repository/MonitoringUptumeRepository'

export class LocationMonitoringUptimeFinder {
	private readonly uptimeRepository: MonitoringUptimeRepository

	constructor({
		locationMonitoringUptimeRepository
	}: {
		locationMonitoringUptimeRepository: MonitoringUptimeRepository
	}) {
		this.uptimeRepository = locationMonitoringUptimeRepository
	}

	async run({ locationId, from, to }: { locationId: string; from?: Date; to?: Date }): Promise<UptimeSummaryDto> {
		const validLocationId = new LocationId(locationId).value
		const endDate = to ?? new Date()
		const startDate = from ?? new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000)

		return this.uptimeRepository.getUptimeSummary({
			targetId: validLocationId,
			from: startDate,
			to: endDate
		})
	}
}
