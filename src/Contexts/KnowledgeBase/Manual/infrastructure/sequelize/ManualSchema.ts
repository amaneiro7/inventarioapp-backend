import { DataTypes, Model, type BelongsToManySetAssociationsMixin, type Sequelize } from 'sequelize'
import { type SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { type CategoryModel } from '../../../../Category/Category/infrastructure/Sequelize/CategorySchema'
import { type CategoryDto } from '../../../../Category/Category/domain/entity/Category.dto'
import { type ModelSeriesModel } from '../../../../ModelSeries/ModelSeries/infraestructure/Sequelize/Schemas/ModelSeriesSchema'
import { type ModelSeriesDto } from '../../../../ModelSeries/ModelSeries/domain/dto/ModelSeries.dto'
import { type SoftwareModel } from '../../../../Software/Software/infrastructure/sequelize/SoftwareSchema'
import { type SoftwareDto } from '../../../../Software/Software/domain/entity/Software.dto'
import { type OperatingSystemFamilyModel } from '../../../../Features/OperatingSystem/OperatingSystemFamily/infrastructure/sequelize/OperatingSystemFamilySchema'
import { type OperatingSystemFamilyDto } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/entity/OperatingSystemFamily.dto'
import { type UserDto } from '../../../../User/user/domain/entity/User.dto'
import {
	type ManualDto,
	type ManualFormatEnum,
	ManualStatusEnum,
	type ManualTypeEnum
} from '../../domain/entity/Manual.dto'

/**
 * @description Sequelize model for the `manuals` KnowledgeBase table.
 */
export class ManualModel
	extends Model<
		Omit<
			ManualDto,
			| 'author'
			| 'updatedBy'
			| 'categories'
			| 'models'
			| 'softwares'
			| 'operatingSystemFamilies'
			| 'createdAt'
			| 'updatedAt'
		>
	>
	implements ManualDto
{
	declare id: string
	declare title: string
	declare slug: string
	declare summary: string | null
	declare manualType: ManualTypeEnum
	declare format: ManualFormatEnum
	declare content: string | null
	declare filePath: string | null
	declare originalFileName: string | null
	declare fileSizeBytes: number | null
	declare mimeType: string | null
	declare documentVersion: string
	declare status: ManualStatusEnum
	declare authorUserId: string
	declare updatedByUserId: string | null
	declare publishedAt: Date | null
	declare version: number
	declare author?: UserDto
	declare updatedBy?: UserDto | null
	declare categories?: CategoryDto[]
	declare models?: ModelSeriesDto[]
	declare softwares?: SoftwareDto[]
	declare operatingSystemFamilies?: OperatingSystemFamilyDto[]
	declare readonly createdAt: Date
	declare readonly updatedAt: Date

	declare setCategories: BelongsToManySetAssociationsMixin<CategoryModel, string>
	declare setModels: BelongsToManySetAssociationsMixin<ModelSeriesModel, string>
	declare setSoftwares: BelongsToManySetAssociationsMixin<SoftwareModel, string>
	declare setOperatingSystemFamilies: BelongsToManySetAssociationsMixin<OperatingSystemFamilyModel, string>

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.User, { as: 'author', foreignKey: 'authorUserId' })
		this.belongsTo(models.User, { as: 'updatedBy', foreignKey: 'updatedByUserId' })
		this.belongsToMany(models.Category, {
			as: 'categories',
			through: 'manual_categories',
			foreignKey: 'manualId',
			otherKey: 'categoryId'
		})
		this.belongsToMany(models.Model, {
			as: 'models',
			through: 'manual_models',
			foreignKey: 'manualId',
			otherKey: 'modelSeriesId'
		})
		this.belongsToMany(models.Software, {
			as: 'softwares',
			through: 'manual_software',
			foreignKey: 'manualId',
			otherKey: 'softwareId'
		})
		this.belongsToMany(models.OperatingSystemFamily, {
			as: 'operatingSystemFamilies',
			through: 'manual_os_families',
			foreignKey: 'manualId',
			otherKey: 'operatingSystemFamilyId'
		})
	}

	static initialize(sequelize: Sequelize): void {
		ManualModel.init(
			{
				id: {
					type: DataTypes.UUID,
					primaryKey: true,
					allowNull: false
				},
				title: {
					type: DataTypes.STRING(200),
					allowNull: false
				},
				slug: {
					type: DataTypes.STRING(220),
					allowNull: false,
					unique: true
				},
				summary: {
					type: DataTypes.TEXT,
					allowNull: true
				},
				manualType: {
					type: DataTypes.STRING(40),
					allowNull: false
				},
				format: {
					type: DataTypes.STRING(40),
					allowNull: false
				},
				content: {
					type: DataTypes.TEXT,
					allowNull: true
				},
				filePath: {
					type: DataTypes.STRING(500),
					allowNull: true
				},
				originalFileName: {
					type: DataTypes.STRING(255),
					allowNull: true
				},
				fileSizeBytes: {
					type: DataTypes.INTEGER,
					allowNull: true
				},
				mimeType: {
					type: DataTypes.STRING(100),
					allowNull: true
				},
				documentVersion: {
					type: DataTypes.STRING(20),
					allowNull: false,
					defaultValue: '1.0'
				},
				status: {
					type: DataTypes.STRING(40),
					allowNull: false,
					defaultValue: ManualStatusEnum.DRAFT
				},
				authorUserId: {
					type: DataTypes.UUID,
					allowNull: false
				},
				updatedByUserId: {
					type: DataTypes.UUID,
					allowNull: true
				},
				publishedAt: {
					type: DataTypes.DATE,
					allowNull: true
				},
				version: {
					type: DataTypes.INTEGER,
					allowNull: false,
					defaultValue: 0
				}
			},
			{
				modelName: 'Manual',
				tableName: 'manuals',
				timestamps: true,
				underscored: true,
				version: true,
				sequelize,
				indexes: [{ fields: ['status', 'manual_type'] }, { fields: ['author_user_id'] }]
			}
		)
	}
}
