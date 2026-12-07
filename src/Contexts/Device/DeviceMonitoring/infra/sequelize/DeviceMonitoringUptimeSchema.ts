import { DataTypes, Model, type Sequelize } from 'sequelize'
import { MonitoringStatuses } from '../../../../Shared/domain/Monitoring/domain/value-object/MonitoringStatus'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'

export interface DeviceMonitorinUptimeAttributes {
	id: string
	deviceId: string
	status: MonitoringStatuses
	startedAt: Date
	endedAt: Date | null
	durationSeconds: number | null
	closeReason: string | null
}

export class DeviceMonitoringUptimeModel
	extends Model<DeviceMonitorinUptimeAttributes>
	implements DeviceMonitorinUptimeAttributes
{
	declare id: string
	declare deviceId: string
	declare status: MonitoringStatuses
	declare startedAt: Date
	declare endedAt: Date | null
	declare durationSeconds: number | null
	declare closeReason: string | null

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Device, { as: 'device', foreignKey: 'deviceId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				deviceId: { type: DataTypes.UUID, allowNull: false },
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
				modelName: 'DeviceMonitoringUptime',
				tableName: 'device_monitoring_uptimes',
				timestamps: false,
				underscored: true,
				sequelize
			}
		)
	}
}
