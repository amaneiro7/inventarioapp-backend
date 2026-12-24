import { DataTypes, Model, type Sequelize } from 'sequelize'
import { StatusOptions } from '../../../../Status/domain/StatusOptions'
import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import type { CategoryId } from '../../../../../Category/Category/domain/valueObject/CategoryId'
import type { DeviceId } from '../../../domain/valueObject/DeviceId'
import type { DeviceSerial } from '../../../domain/valueObject/DeviceSerial'
import type { DeviceActivo } from '../../../domain/valueObject/DeviceActivo'
import type { BrandId } from '../../../../../Brand/domain/valueObject/BrandId'
import type { DeviceObservation } from '../../../domain/valueObject/DeviceObservation'
import type { DeviceStocknumber } from '../../../domain/valueObject/DeviceStock'
import type { DeviceDto } from '../../../domain/dto/Device.dto'
import type { BrandDto } from '../../../../../Brand/domain/entity/Brand.dto'
import type { CategoryDto } from '../../../../../Category/Category/domain/entity/Category.dto'
import type { EmployeeDto } from '../../../../../employee/Employee/domain/entity/Employee.dto'
import type { HistoryDto } from '../../../../../History/domain/entity/History.dto'
import type { LocationDto } from '../../../../../Location/Location/domain/entity/Location.dto'
import type { ModelSeriesDto } from '../../../../../ModelSeries/ModelSeries/domain/dto/ModelSeries.dto'
import type { StatusDto } from '../../../../Status/domain/entity/Status.dto'
import type { SequelizeModels } from '../../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { ModelSeriesId } from '../../../../../ModelSeries/ModelSeries/domain/valueObject/ModelSeriesId'
import type { EmployeeId } from '../../../../../employee/Employee/domain/valueObject/EmployeeId'
import type { LocationId } from '../../../../../Location/Location/domain/valueObject/LocationId'
import type { DeviceComputerDto } from '../../../domain/dto/Computer.dto'
import type { DeviceHardDriveDto } from '../../../domain/dto/HardDrive.dto'
import type { DevicePrinterDto } from '../../../domain/dto/Printer.dto'
import type { StatusId } from '../../../../Status/domain/valueObject/StatusId'

/**
 * @class DeviceModel
 * @extends Model
 * @description Sequelize model for the `Device` entity. Defines the table structure, columns, and associations.
 */
export class DeviceModel
	extends Model<
		Omit<
			DeviceDto,
			| 'status'
			| 'category'
			| 'brand'
			| 'parentDevice'
			| 'peripherals'
			| 'model'
			| 'employee'
			| 'location'
			| 'computer'
			| 'hardDrive'
			| 'printer'
			| 'history'
			| 'updatedAt'
			| 'createdAt'
		>
	>
	implements DeviceDto
{
	declare id: Primitives<DeviceId>
	declare serial: Primitives<DeviceSerial>
	declare activo: Primitives<DeviceActivo>
	declare statusId: Primitives<StatusId>
	declare categoryId: Primitives<CategoryId>
	declare brandId: Primitives<BrandId>
	declare modelId: Primitives<ModelSeriesId>
	declare employeeId: Primitives<EmployeeId>
	declare parentDeviceId: Primitives<DeviceId> | null
	declare parentDevice?: DeviceDto | null
	declare peripherals?: DeviceDto[]
	declare locationId: Primitives<LocationId>
	declare observation: Primitives<DeviceObservation>
	declare stockNumber: Primitives<DeviceStocknumber>
	declare version?: number
	declare status: StatusDto
	declare category: CategoryDto
	declare brand: BrandDto
	declare model: ModelSeriesDto
	declare employee: EmployeeDto
	declare location: LocationDto
	declare computer: DeviceComputerDto | null
	declare hardDrive: DeviceHardDriveDto | null
	declare printer: DevicePrinterDto | null
	declare history: HistoryDto[]
	declare updatedAt: Date
	declare createdAt: Date

	/**
	 * @static
	 * @method associate
	 * @description Defines the relationships between the `DeviceModel` and other models.
	 * @param {Sequelize['models']} models An object containing all initialized Sequelize models.
	 */
	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Category, { as: 'category', foreignKey: 'categoryId' })
		this.belongsTo(models.Brand, { as: 'brand', foreignKey: 'brandId' })
		this.belongsTo(models.Model, { as: 'model', foreignKey: 'modelId' })
		this.belongsTo(models.Status, { as: 'status', foreignKey: 'statusId' })
		this.belongsTo(models.Employee, { as: 'employee', foreignKey: 'employeeId' })
		this.belongsTo(models.Location, { as: 'location', foreignKey: 'locationId' })
		this.belongsTo(models.Device, { as: 'parentDevice', foreignKey: 'parentDeviceId' })
		this.hasMany(models.Device, { as: 'peripherals', foreignKey: 'parentDeviceId' })
		this.hasOne(models.DeviceHardDrive, { as: 'hardDrive', foreignKey: 'deviceId' })
		this.hasOne(models.DeviceComputer, { as: 'computer', foreignKey: 'deviceId' })
		this.hasOne(models.DeviceMonitoring, { as: 'deviceMonitoring', foreignKey: 'deviceId' })
		this.hasOne(models.DevicePrinter, { as: 'printer', foreignKey: 'deviceId' })
		this.hasMany(models.History, { as: 'history', foreignKey: 'deviceId' })
		this.hasMany(models.ShipmentDevice, { as: 'shipmentDevice', foreignKey: 'deviceId' })
	}

	/**
	 * @static
	 * @method initialize
	 * @description Initializes the `DeviceModel` with its schema definition and configuration.
	 * @param {Sequelize} sequelize The Sequelize instance.
	 */
	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				activo: { type: DataTypes.STRING, unique: true, allowNull: true },
				serial: { type: DataTypes.STRING, allowNull: true },
				statusId: { type: DataTypes.STRING, allowNull: false, field: 'status_id' },
				categoryId: { type: DataTypes.STRING, allowNull: false, field: 'category_id' },
				brandId: { type: DataTypes.UUID, allowNull: false, field: 'brand_id' },
				modelId: { type: DataTypes.UUID, allowNull: false, field: 'model_id' },
				employeeId: { type: DataTypes.UUID, allowNull: true, field: 'employee_id' },
				parentDeviceId: { type: DataTypes.UUID, allowNull: true, field: 'parent_device_id' },
				locationId: {
					type: DataTypes.UUID,
					allowNull: true,
					field: 'location_id',
					validate: {
						onlyNullIf(value: Primitives<LocationId> | null) {
							// Si el estatus NO es desincorporado y no hay ubicación, lanzamos error
							if (this.statusId !== StatusOptions.DESINCORPORADO && !value) {
								throw new Error('Un equipo activo o en stock debe tener una ubicación asignada.')
							}
						}
					}
				},
				observation: { type: DataTypes.TEXT, allowNull: true },
				stockNumber: { type: DataTypes.STRING, allowNull: true },
				version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
			},
			{
				modelName: 'Device',
				tableName: 'devices',
				timestamps: true,
				underscored: true,
				sequelize,
				indexes: [
					{ unique: true, fields: ['serial', 'brand_id'], name: 'unique_device_serial_per_brand' },
					{ fields: ['status_id'], name: 'device_status_id_idx' },
					{ fields: ['category_id'], name: 'device_category_id_idx' },
					{ fields: ['brand_id'], name: 'device_brand_id_idx' },
					{ fields: ['model_id'], name: 'device_model_id_idx' },
					{ fields: ['employee_id'], name: 'device_employee_id_idx' },
					{ fields: ['location_id'], name: 'device_location_id_idx' },
					// OPTIMIZACIÓN: Índices compuestos para filtros frecuentes en dashboards
					{ fields: ['status_id', 'category_id'], name: 'device_status_category_id_idx' },
					{ fields: ['location_id', 'status_id'], name: 'device_location_status_id_idx' }
				]
			}
		)
	}
}
