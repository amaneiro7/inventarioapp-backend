import { DataTypes, Model, type Sequelize } from 'sequelize'
import { MonitoringStatuses } from '../../../../Shared/domain/Monitoring/domain/value-object/MonitoringStatus'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'

export interface LocationMonitorinUptimeAttributes {
	id: string
	locationId: string
	status: MonitoringStatuses
	startedAt: Date
	endedAt: Date | null
	durationSeconds: number | null
	closeReason: string | null
}

export class LocationMonitoringUptimeModel
	extends Model<LocationMonitorinUptimeAttributes>
	implements LocationMonitorinUptimeAttributes
{
	declare id: string
	declare locationId: string
	declare status: MonitoringStatuses
	declare startedAt: Date
	declare endedAt: Date | null
	declare durationSeconds: number | null
	declare closeReason: string | null

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Location, { as: 'location', foreignKey: 'locationId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				locationId: { type: DataTypes.UUID, allowNull: false },
				status: {
					type: DataTypes.ENUM(...Object.values(MonitoringStatuses)),
					allowNull: false
				},
				startedAt: { type: DataTypes.DATE, allowNull: false },
				endedAt: { type: DataTypes.DATE, allowNull: true },
				durationSeconds: { type: DataTypes.INTEGER, allowNull: true },
				closeReason: { type: DataTypes.STRING(30), allowNull: true }
			},
			{
				modelName: 'LocationMonitoringUptime',
				tableName: 'location_monitoring_uptimes',
				timestamps: false,
				underscored: true,
				sequelize
			}
		)
	}
}
