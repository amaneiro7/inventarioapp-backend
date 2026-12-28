import { DataTypes, Model, type Sequelize } from 'sequelize'
import { EmployeeTypesEnum, type EmployeeType } from '../../domain/valueObject/EmployeeType'
import { Nationalities, type EmployeeNationality } from '../../domain/valueObject/EmployeeNationality'
import type { Primitives } from '../../../../Shared/domain/value-object/Primitives'
import type { EmployeeId } from '../../domain/valueObject/EmployeeId'
import type { EmployeeUserName } from '../../domain/valueObject/EmployeeUsername'
import type { EmployeeCode } from '../../domain/valueObject/EmployeCode'
import type { EmployeeName } from '../../domain/valueObject/EmployeeName'
import type { EmployeeEmail } from '../../domain/valueObject/EmployeeEmail'
import type { EmployeeIsStillWorking } from '../../domain/valueObject/EmployeeIsStillWorking'
import type { EmployeeCedula } from '../../domain/valueObject/EmployeeCedula'
import type { EmployeeLastName } from '../../domain/valueObject/EmployeeLastName'
import type { CargoId } from '../../../Cargo/domain/valueObject/CargoId'
import type { Extension } from '../../domain/valueObject/Extension'
import type { PhoneNumber } from '../../domain/valueObject/PhoneNumber'
import type { EmployeeDto, EmployeeUserAccountDto } from '../../domain/entity/Employee.dto'
import type { LocationDto } from '../../../../Location/Location/domain/entity/Location.dto'
import type { CargoDto } from '../../../Cargo/domain/entity/Cargo.dto'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { LocationId } from '../../../../Location/Location/domain/valueObject/LocationId'
import type { HistoryDto } from '../../../../History/domain/entity/History.dto'
import type { UnidadId } from '../../../Unidad/domain/valueObject/UnidadId'
import type { UnidadDto } from '../../../Unidad/domain/entity/Unidad.dto'

/**
 * @description Sequelize model for the `Employee` entity.
 */
export class EmployeeModel
	extends Model<Omit<EmployeeDto, 'location' | 'unidad' | 'cargo' | 'history'>>
	implements EmployeeDto
{
	declare id: Primitives<EmployeeId>
	declare userName: Primitives<EmployeeUserName>
	declare type: Primitives<EmployeeType>
	declare name: Primitives<EmployeeName>
	declare lastName: Primitives<EmployeeLastName>
	declare email: Primitives<EmployeeEmail>
	declare isStillWorking: Primitives<EmployeeIsStillWorking>
	declare employeeCode: Primitives<EmployeeCode>
	declare nationality: Primitives<EmployeeNationality>
	declare cedula: Primitives<EmployeeCedula>
	declare locationId: Primitives<LocationId> | null
	declare unidadId: Primitives<UnidadId> | null
	declare cargoId: Primitives<CargoId> | null
	declare extension: Primitives<Extension>[]
	declare phone: Primitives<PhoneNumber>[]
	declare version: number
	declare history: HistoryDto[] | null
	declare location: LocationDto
	declare unidad: Omit<UnidadDto, 'cargos'>

	declare cargo: Omit<CargoDto, 'unidades'>
	declare user?: EmployeeUserAccountDto | null

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Cargo, { as: 'cargo', foreignKey: 'cargoId' })
		this.belongsTo(models.Location, { as: 'location', foreignKey: 'locationId' })
		this.belongsTo(models.Unidad, { as: 'unidad', foreignKey: 'unidadId' })
		this.hasOne(models.User, { as: 'user', foreignKey: 'employeeId' })
		this.hasMany(models.Device, { as: 'devices', foreignKey: 'employeeId' })
		this.hasMany(models.History, { as: 'history', foreignKey: 'employeeId' })
		this.hasMany(models.Shipment, { as: 'toEmployee', foreignKey: 'receivedBy' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				userName: { type: DataTypes.STRING, allowNull: false, unique: false },
				type: {
					type: DataTypes.ENUM(...Object.values(EmployeeTypesEnum)),
					allowNull: false,
					defaultValue: EmployeeTypesEnum.REGULAR
				},
				name: { type: DataTypes.STRING, allowNull: true },
				lastName: { type: DataTypes.STRING, allowNull: true },
				email: { type: DataTypes.STRING, allowNull: true, validate: { isEmail: true } },
				isStillWorking: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
				employeeCode: { type: DataTypes.INTEGER, allowNull: true, unique: true },
				nationality: { type: DataTypes.ENUM(...Object.values(Nationalities)), allowNull: true },
				cedula: { type: DataTypes.INTEGER, allowNull: true },
				locationId: { type: DataTypes.UUID, allowNull: true },
				unidadId: { type: DataTypes.UUID, allowNull: true },
				cargoId: { type: DataTypes.UUID, allowNull: true },
				extension: { type: DataTypes.ARRAY(DataTypes.STRING), defaultValue: [] },
				phone: { type: DataTypes.ARRAY(DataTypes.STRING), defaultValue: [] },
				version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
			},
			{
				modelName: 'Employee',
				tableName: 'employees',
				timestamps: true,
				underscored: true,
				sequelize,
				indexes: [
					// Índices únicos parciales: Solo aplican si el empleado está activo
					{
						unique: true,
						fields: ['user_name'],
						where: { is_still_working: true },
						name: 'unique_username_active_employee'
					},
					{
						unique: true,
						fields: ['email'],
						where: { is_still_working: true },
						name: 'unique_email_active_employee'
					},
					{
						unique: true,
						fields: ['cedula'],
						where: { is_still_working: true },
						name: 'unique_cedula_active_employee'
					},
					// Índices de rendimiento para claves foráneas (Mejora drástica en JOINs)
					{ fields: ['location_id'] },
					{ fields: ['cargo_id'] },
					{ fields: ['unidad_id'] }
				]
			}
		)
	}
}
