import { CacheService } from '../../../../Shared/domain/CacheService'
import { SequelizeMonitoringUptimeBase } from '../../../../Shared/domain/Monitoring/infra/SequelizeMonitoringUptimeBase'
import { DeviceMonitoringUptimeModel } from './DeviceMonitoringUptimeSchema'

export class SequelizeDeviceMonitoringUptimeRepository extends SequelizeMonitoringUptimeBase {
	constructor({ cache }: { cache: CacheService }) {
		super({
			model: DeviceMonitoringUptimeModel,
			uptimeTableName: 'device_monitoring_uptimes',
			uptimeForeignKeyColumn: 'device_id',
			uptimeModelField: 'deviceId',
			monitoringTableName: 'device_monitorings',
			cacheKeyPrefix: 'deviceMonitoring',
			cache
		})
	}
}
