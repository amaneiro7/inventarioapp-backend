import { Model, DataTypes } from 'sequelize'
import type { Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { OperatingSystemDto } from '../../../OperatingSystem/domain/entity/OperatingSystem.dto'
import type { OperatingSystemFamilyDto } from '../../domain/entity/OperatingSystemFamily.dto'

export class OperatingSystemFamilyModel
	extends Model<Omit<OperatingSystemFamilyDto, 'versions'>>
	implements OperatingSystemFamilyDto
{
	declare id: string
	declare name: string
	declare versions?: OperatingSystemDto[]

	static associate(models: SequelizeModels): void {
		this.hasMany(models.OperatingSystemVersion, {
			as: 'versions',
			foreignKey: 'operatingSystemFamilyId'
		})
	}
	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.STRING(50), primaryKey: true, allowNull: false },
				name: { type: DataTypes.STRING(100), allowNull: false, unique: true }
			},
			{
				modelName: 'OperatingSystemFamily',
				tableName: 'operating_systems',
				timestamps: false,
				underscored: true,
				sequelize
			}
		)
	}
}
