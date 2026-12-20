import { DataTypes, Model, type Sequelize } from 'sequelize'
import { type HistoryDto } from '../../domain/entity/History.dto'
import { type ActionType, acionTypes } from '../../domain/valueObject/HistoryAction'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type DeviceId } from '../../../Device/Device/domain/valueObject/DeviceId'
import { type HistoryEntityId } from '../../domain/valueObject/HistoryEntityId'
import { type HistoryEntityTypeValue, historyEntityTypes } from '../../domain/valueObject/HistoryEntityType'
import { type HistoryId } from '../../domain/valueObject/HistoryId'
import { type UserId } from '../../../User/user/domain/valueObject/UserId'
import { type HistoryEmployee } from '../../domain/HistoryEmployee'
import { type DeviceDto } from '../../../Device/Device/domain/dto/Device.dto'
import { type EmployeeDto } from '../../../employee/Employee/domain/entity/Employee.dto'
import { type UserDto } from '../../../User/user/domain/entity/User.dto'
import { type CreatedAt } from '../../domain/valueObject/CreatedAt'

export class HistoryModel extends Model<Omit<HistoryDto, 'employee' | 'device' | 'user'>> implements HistoryDto {
	declare id: Primitives<HistoryId>
	declare entityType: HistoryEntityTypeValue
	declare entityId: Primitives<HistoryEntityId>
	declare deviceId: Primitives<DeviceId> | null
	declare userId: Primitives<UserId> | null
	declare employeeId: Primitives<HistoryEmployee>
	declare action: ActionType
	declare oldData: Record<string, unknown>
	declare newData: Record<string, unknown>
	declare createdAt: Primitives<CreatedAt>
	// joins
	declare employee: EmployeeDto | null
	declare device: DeviceDto | null
	declare user: UserDto | null

	static async associate(models: Sequelize['models']): Promise<void> {
		this.belongsTo(models.User, { as: 'user', foreignKey: 'userId' }) // A history belongs to a user
		this.belongsTo(models.Device, { as: 'device', foreignKey: 'deviceId' }) // A history belongs to a device
		this.belongsTo(models.Employee, {
			as: 'employee',
			foreignKey: 'employeeId'
		}) // A history belongs to an employee
	}
	static async initialize(sequelize: Sequelize): Promise<void> {
		HistoryModel.init(
			{
				id: {
					type: DataTypes.UUID,
					primaryKey: true,
					allowNull: false
				},
				entityType: {
					type: DataTypes.STRING(60),
					allowNull: false,
					defaultValue: historyEntityTypes.DEVICE,
					field: 'entity_type'
				},
				entityId: {
					type: DataTypes.STRING(255),
					allowNull: false,
					field: 'entity_id'
				},
				deviceId: {
					type: DataTypes.UUID,
					allowNull: true
				},
				userId: {
					type: DataTypes.UUID,
					allowNull: true
				},
				employeeId: {
					type: DataTypes.UUID,
					allowNull: true
				},
				action: {
					type: DataTypes.ENUM,
					values: Object.values(acionTypes),
					allowNull: false
				},
				oldData: {
					type: DataTypes.JSON,
					allowNull: false
				},
				newData: {
					type: DataTypes.JSON,
					allowNull: false
				},
				createdAt: {
					type: DataTypes.DATE,
					allowNull: false
				}
			},
			{
				modelName: 'History',
				tableName: 'histories',
				underscored: true,
				sequelize,
				indexes: [
					{ fields: ['entity_type', 'entity_id'] },
					{ fields: ['entity_type'] },
					{ fields: ['device_id'] },
					{ fields: ['user_id'] },
					{ fields: ['employee_id'] },
					{ fields: ['action'] },
					{ fields: ['created_at'] }
				]
			}
		)
	}
}
