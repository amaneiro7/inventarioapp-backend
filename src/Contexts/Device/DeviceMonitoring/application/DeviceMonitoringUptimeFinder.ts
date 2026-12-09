import { DeviceId } from '../../Device/domain/valueObject/DeviceId'
import type { MonitoringUptimeRepository } from '../../../Shared/domain/Monitoring/domain/repository/MonitoringUptumeRepository'
import type { UptimeSummaryDto } from '../../../Shared/domain/Monitoring/domain/entity/MonitoringUptime.dto'

export class DeviceMonitoringUptimeFinder {
	private readonly deviceMonitoringUptimeRepository: MonitoringUptimeRepository

	constructor({
		deviceMonitoringUptimeRepository
	}: {
		deviceMonitoringUptimeRepository: MonitoringUptimeRepository
	}) {
		this.deviceMonitoringUptimeRepository = deviceMonitoringUptimeRepository
	}

	async run({ deviceId, from, to }: { deviceId: string; from?: Date; to?: Date }): Promise<UptimeSummaryDto> {
		const validDeviceId = new DeviceId(deviceId).value
		const endDate = to ?? new Date()
		// Por defecto: últimos 30 días si no se proporciona 'from'
		const startDate = from ?? new Date(endDate.getTime() - 30 * 24 * 60 * 60 * 1000)

		return this.deviceMonitoringUptimeRepository.getUptimeSummary({
			targetId: validDeviceId,
			from: startDate,
			to: endDate
		})
	}
}
