import { DataTypes, Model, type Sequelize } from 'sequelize'
import { type SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { type SoftwareProfileItemPrimitives } from '../../domain/entity/SoftwareProfile.dto'

export class SoftwareProfileItemModel
	extends Model<SoftwareProfileItemPrimitives>
	implements SoftwareProfileItemPrimitives
{
	declare id: string
	declare profileId: string
	declare softwareId: string
	declare defaultLicenseId: string | null
	declare isRequired: boolean
	declare notes: string | null
	declare readonly createdAt: Date
	declare readonly updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.SoftwareProfile, { as: 'profile', foreignKey: 'profileId' })
		this.belongsTo(models.Software, { as: 'software', foreignKey: 'softwareId' })
		this.belongsTo(models.SoftwareLicense, { as: 'defaultLicense', foreignKey: 'defaultLicenseId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				profileId: { type: DataTypes.UUID, allowNull: false, field: 'profile_id' },
				softwareId: { type: DataTypes.UUID, allowNull: false, field: 'software_id' },
				defaultLicenseId: { type: DataTypes.UUID, allowNull: true, field: 'default_license_id' },
				isRequired: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_required' },
				notes: { type: DataTypes.TEXT, allowNull: true }
			},
			{
				modelName: 'SoftwareProfileItem',
				tableName: 'software_profile_items',
				timestamps: true,
				underscored: true,
				sequelize,
				indexes: [{ unique: true, fields: ['profile_id', 'software_id'] }]
			}
		)
	}
}
