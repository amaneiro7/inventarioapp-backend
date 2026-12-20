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
import { type KnownErrorDto, KnownErrorSeverityEnum, KnownErrorStatusEnum } from '../../domain/entity/KnownError.dto'

/**
 * @description Sequelize model for the `known_errors` KnowledgeBase table.
 */
export class KnownErrorModel
	extends Model<
		Omit<
			KnownErrorDto,
			| 'reportedBy'
			| 'verifiedBy'
			| 'categories'
			| 'models'
			| 'softwares'
			| 'operatingSystemFamilies'
			| 'createdAt'
			| 'updatedAt'
		>
	>
	implements KnownErrorDto
{
	declare id: string
	declare code: string
	declare technicalCode: string | null
	declare title: string
	declare symptoms: string
	declare rootCause: string | null
	declare resolutionSteps: string
	declare workaround: string | null
	declare severity: KnownErrorSeverityEnum
	declare status: KnownErrorStatusEnum
	declare occurrenceCount: number
	declare reportedByUserId: string
	declare verifiedByUserId: string | null
	declare version: number
	declare reportedBy?: UserDto
	declare verifiedBy?: UserDto | null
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
		this.belongsTo(models.User, { as: 'reportedBy', foreignKey: 'reportedByUserId' })
		this.belongsTo(models.User, { as: 'verifiedBy', foreignKey: 'verifiedByUserId' })
		this.belongsToMany(models.Category, {
			as: 'categories',
			through: 'known_error_categories',
			foreignKey: 'knownErrorId',
			otherKey: 'categoryId'
		})
		this.belongsToMany(models.Model, {
			as: 'models',
			through: 'known_error_models',
			foreignKey: 'knownErrorId',
			otherKey: 'modelSeriesId'
		})
		this.belongsToMany(models.Software, {
			as: 'softwares',
			through: 'known_error_software',
			foreignKey: 'knownErrorId',
			otherKey: 'softwareId'
		})
		this.belongsToMany(models.OperatingSystemFamily, {
			as: 'operatingSystemFamilies',
			through: 'known_error_os_families',
			foreignKey: 'knownErrorId',
			otherKey: 'operatingSystemFamilyId'
		})
	}

	static initialize(sequelize: Sequelize): void {
		KnownErrorModel.init(
			{
				id: {
					type: DataTypes.UUID,
					primaryKey: true,
					allowNull: false
				},
				code: {
					type: DataTypes.STRING(40),
					allowNull: false,
					unique: true
				},
				technicalCode: {
					type: DataTypes.STRING(80),
					allowNull: true
				},
				title: {
					type: DataTypes.STRING(200),
					allowNull: false
				},
				symptoms: {
					type: DataTypes.TEXT,
					allowNull: false
				},
				rootCause: {
					type: DataTypes.TEXT,
					allowNull: true
				},
				resolutionSteps: {
					type: DataTypes.TEXT,
					allowNull: false
				},
				workaround: {
					type: DataTypes.TEXT,
					allowNull: true
				},
				severity: {
					type: DataTypes.STRING(40),
					allowNull: false,
					defaultValue: KnownErrorSeverityEnum.MEDIUM
				},
				status: {
					type: DataTypes.STRING(40),
					allowNull: false,
					defaultValue: KnownErrorStatusEnum.DRAFT
				},
				occurrenceCount: {
					type: DataTypes.INTEGER,
					allowNull: false,
					defaultValue: 0
				},
				reportedByUserId: {
					type: DataTypes.UUID,
					allowNull: false
				},
				verifiedByUserId: {
					type: DataTypes.UUID,
					allowNull: true
				},
				version: {
					type: DataTypes.INTEGER,
					allowNull: false,
					defaultValue: 0
				}
			},
			{
				modelName: 'KnownError',
				tableName: 'known_errors',
				timestamps: true,
				underscored: true,
				version: true,
				sequelize,
				indexes: [{ fields: ['status', 'severity'] }, { fields: ['technical_code'] }]
			}
		)
	}
}
