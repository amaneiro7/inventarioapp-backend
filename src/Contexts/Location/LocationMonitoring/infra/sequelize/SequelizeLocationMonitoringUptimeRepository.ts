import { CacheService } from '../../../../Shared/domain/CacheService'
import { SequelizeMonitoringUptimeBase } from '../../../../Shared/domain/Monitoring/infra/SequelizeMonitoringUptimeBase'
import { LocationMonitoringUptimeModel } from './LocationMonitoringUptimeSchema'

export class SequelizeLocationMonitoringUptimeRepository extends SequelizeMonitoringUptimeBase {
	constructor({ cache }: { cache: CacheService }) {
		super({
			model: LocationMonitoringUptimeModel,
			uptimeTableName: 'location_monitoring_uptimes',
			uptimeForeignKeyColumn: 'location_id',
			uptimeModelField: 'locationId',
			monitoringTableName: 'location_monitorings',
			cacheKeyPrefix: 'locationMonitoring',
			cache
		})
	}
}
