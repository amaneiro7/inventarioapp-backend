import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { OperatingSystemDto } from '../../domain/entity/OperatingSystem.dto'
import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import type { OperatingSystemId } from '../../domain/valueObject/OperatingSystemId'
import type { OperatingSystemVersion } from '../../domain/valueObject/OperatingSystemVersion'
import type { OperatingSystemName } from '../../domain/valueObject/OperatingSystemName'
import type { OperatingSystemBuildNumber } from '../../domain/valueObject/OperatingSystemBuildNumber'
import type { OperatingSystemFamilyId } from '../../../OperatingSystemFamily/domain/valueObject/OperatingSystemFamilyId'
import type { OperatingSystemFamilyDto } from '../../../OperatingSystemFamily/domain/entity/OperatingSystemFamily.dto'
import type { SequelizeModels } from '../../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'

/**
 * @description Sequelize model for the `OperatingSystem` entity.
 */
export class OperatingSystemModel
	extends Model<Omit<OperatingSystemDto, 'operatingSystemfamily'>>
	implements OperatingSystemDto
{
	declare id: Primitives<OperatingSystemId>
	declare name: Primitives<OperatingSystemName>
	declare buildNumber: Primitives<OperatingSystemBuildNumber>
	declare version: Primitives<OperatingSystemVersion>
	declare operatingSystemFamilyId: Primitives<OperatingSystemFamilyId>
	declare operatingSystemfamily: Omit<OperatingSystemFamilyDto, 'versions'>

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.OperatingSystemFamily, { as: 'family', foreignKey: 'operatingSystemFamilyId' })
		this.hasMany(models.DeviceComputer, { as: 'computer', foreignKey: 'operatingSystemId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: {
					type: DataTypes.STRING,
					primaryKey: true,
					allowNull: false,
					autoIncrement: true
				},
				name: {
					type: DataTypes.STRING,
					allowNull: false,
					unique: false
				},
				buildNumber: {
					type: DataTypes.STRING,
					allowNull: true,
					unique: true
				},
				version: {
					type: DataTypes.STRING,
					allowNull: true,
					unique: true
				},
				operatingSystemFamilyId: {
					type: DataTypes.STRING(50),
					allowNull: false,
					field: 'operating_system_id'
				}
			},
			{
				modelName: 'OperatingSystemVersion',
				tableName: 'operating_system_versions',
				timestamps: false,
				underscored: true,
				sequelize,
				indexes: [{ fields: ['name'] }]
			}
		)
	}
}
