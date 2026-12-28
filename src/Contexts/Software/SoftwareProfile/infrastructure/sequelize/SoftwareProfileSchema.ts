import { type BelongsToManySetAssociationsMixin, DataTypes, Model, type Sequelize } from 'sequelize'
import { type SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { type CargoModel } from '../../../../employee/Cargo/infrastructure/sequelize/CargoSchema'
import { type CategoryModel } from '../../../../Category/Category/infrastructure/Sequelize/CategorySchema'
import { type SoftwareProfile, type SoftwareProfileDto } from '../../domain/entity/SoftwareProfile.dto'

export class SoftwareProfileModel extends Model<SoftwareProfile> implements SoftwareProfileDto {
	declare id: string
	declare name: string
	declare description: string | null
	declare isBaseDefault: boolean
	declare isActive: boolean
	declare version: number
	declare readonly createdAt: Date
	declare readonly updatedAt: Date

	declare setCargos: BelongsToManySetAssociationsMixin<CargoModel, string>
	declare setCategories: BelongsToManySetAssociationsMixin<CategoryModel, string>

	static associate(models: SequelizeModels): void {
		this.hasMany(models.SoftwareProfileItem, { as: 'items', foreignKey: 'profileId' })
		this.belongsToMany(models.Cargo, {
			as: 'cargos',
			through: 'software_profile_cargos',
			foreignKey: 'profileId',
			otherKey: 'cargoId'
		})
		this.belongsToMany(models.Category, {
			as: 'categories',
			through: 'software_profile_categories',
			foreignKey: 'profileId',
			otherKey: 'categoryId'
		})
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				name: { type: DataTypes.STRING(150), allowNull: false, unique: true },
				description: { type: DataTypes.TEXT, allowNull: true },
				isBaseDefault: {
					type: DataTypes.BOOLEAN,
					allowNull: false,
					defaultValue: false,
					field: 'is_base_default'
				},
				isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
				version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
			},
			{
				modelName: 'SoftwareProfile',
				tableName: 'software_profiles',
				timestamps: true,
				underscored: true,
				sequelize,
				indexes: [{ fields: ['is_base_default', 'is_active'] }]
			}
		)
	}
}
