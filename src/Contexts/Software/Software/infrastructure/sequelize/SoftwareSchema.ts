import {
	DataTypes,
	Model,
	type BelongsToManyAddAssociationsMixin,
	type BelongsToManyGetAssociationsMixin,
	type BelongsToManySetAssociationsMixin,
	type Sequelize
} from 'sequelize'
import { type SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { type OperatingSystemFamilyModel } from '../../../../Features/OperatingSystem/OperatingSystemFamily/infrastructure/sequelize/OperatingSystemFamilySchema'
import { type OperatingSystemFamilyDto } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/entity/OperatingSystemFamily.dto'
import {
	SoftwareApprovalStatusEnum,
	type SoftwareDto,
	type SoftwareLicenseModelEnum,
	type SoftwareTypeEnum
} from '../../domain/entity/Software.dto'

/**
 * @description Sequelize model for the `softwares` catalog table.
 */
export class SoftwareModel
	extends Model<Omit<SoftwareDto, 'compatibleOsFamilies' | 'createdAt' | 'updatedAt'>>
	implements SoftwareDto
{
	declare id: string
	declare name: string
	declare publisher: string
	declare softwareType: SoftwareTypeEnum
	declare licenseModel: SoftwareLicenseModelEnum
	declare approvalStatus: SoftwareApprovalStatusEnum
	declare officialUrl: string | null
	declare description: string | null
	declare isActive: boolean
	declare version: number
	declare compatibleOsFamilies?: OperatingSystemFamilyDto[]
	declare readonly createdAt: Date
	declare readonly updatedAt: Date

	declare getCompatibleOsFamilies: BelongsToManyGetAssociationsMixin<OperatingSystemFamilyModel>
	declare setCompatibleOsFamilies: BelongsToManySetAssociationsMixin<OperatingSystemFamilyModel, string>
	declare addCompatibleOsFamilies: BelongsToManyAddAssociationsMixin<OperatingSystemFamilyModel, string>

	static associate(models: SequelizeModels): void {
		this.belongsToMany(models.OperatingSystemFamily, {
			as: 'compatibleOsFamilies',
			through: 'software_os_compatibility',
			foreignKey: 'softwareId',
			otherKey: 'operatingSystemFamilyId'
		})
		this.hasMany(models.SoftwareLicense, { as: 'licenses', foreignKey: 'softwareId' })
		this.hasMany(models.SoftwareAssignment, { as: 'assignments', foreignKey: 'softwareId' })
		this.belongsToMany(models.Manual, {
			as: 'manuals',
			through: 'manual_software',
			foreignKey: 'softwareId',
			otherKey: 'manualId'
		})
		this.belongsToMany(models.KnownError, {
			as: 'knownErrors',
			through: 'known_error_software',
			foreignKey: 'softwareId',
			otherKey: 'knownErrorId'
		})
	}

	static initialize(sequelize: Sequelize): void {
		SoftwareModel.init(
			{
				id: {
					type: DataTypes.UUID,
					primaryKey: true,
					allowNull: false
				},
				name: {
					type: DataTypes.STRING(150),
					allowNull: false,
					unique: true
				},
				publisher: {
					type: DataTypes.STRING(120),
					allowNull: false
				},
				softwareType: {
					type: DataTypes.STRING(40),
					allowNull: false
				},
				licenseModel: {
					type: DataTypes.STRING(40),
					allowNull: false
				},
				approvalStatus: {
					type: DataTypes.STRING(40),
					allowNull: false,
					defaultValue: SoftwareApprovalStatusEnum.APPROVED
				},
				officialUrl: {
					type: DataTypes.STRING(500),
					allowNull: true
				},
				description: {
					type: DataTypes.TEXT,
					allowNull: true
				},
				isActive: {
					type: DataTypes.BOOLEAN,
					allowNull: false,
					defaultValue: true
				},
				version: {
					type: DataTypes.INTEGER,
					allowNull: false,
					defaultValue: 0
				}
			},
			{
				modelName: 'Software',
				tableName: 'softwares',
				timestamps: true,
				underscored: true,
				version: true,
				sequelize,
				indexes: [{ fields: ['software_type'] }, { fields: ['approval_status', 'is_active'] }]
			}
		)
	}
}
