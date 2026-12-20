import { DataTypes, Model, type Sequelize } from 'sequelize'
import { type SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { type SoftwareDto } from '../../../Software/domain/entity/Software.dto'
import { SoftwareLicenseStatusEnum, type SoftwareLicenseDto } from '../../domain/entity/SoftwareLicense.dto'

/**
 * @description Sequelize model for the `software_licenses` table.
 */
export class SoftwareLicenseModel
	extends Model<Omit<SoftwareLicenseDto, 'software' | 'createdAt' | 'updatedAt'>>
	implements SoftwareLicenseDto
{
	declare id: string
	declare softwareId: string
	declare licenseKey: string | null
	declare contractCode: string | null
	declare totalSeats: number | null
	declare purchaseDate: string | null
	declare expirationDate: string | null
	declare status: SoftwareLicenseStatusEnum
	declare notes: string | null
	declare version: number
	declare software?: SoftwareDto
	declare readonly createdAt: Date
	declare readonly updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Software, { as: 'software', foreignKey: 'softwareId' })
		this.hasMany(models.SoftwareAssignment, { as: 'assignments', foreignKey: 'softwareLicenseId' })
	}

	static initialize(sequelize: Sequelize): void {
		SoftwareLicenseModel.init(
			{
				id: {
					type: DataTypes.UUID,
					primaryKey: true,
					allowNull: false
				},
				softwareId: {
					type: DataTypes.UUID,
					allowNull: false
				},
				licenseKey: {
					type: DataTypes.STRING(255),
					allowNull: true
				},
				contractCode: {
					type: DataTypes.STRING(120),
					allowNull: true
				},
				totalSeats: {
					type: DataTypes.INTEGER,
					allowNull: true
				},
				purchaseDate: {
					type: DataTypes.DATEONLY,
					allowNull: true
				},
				expirationDate: {
					type: DataTypes.DATEONLY,
					allowNull: true
				},
				status: {
					type: DataTypes.STRING(40),
					allowNull: false,
					defaultValue: SoftwareLicenseStatusEnum.ACTIVE
				},
				notes: {
					type: DataTypes.TEXT,
					allowNull: true
				},
				version: {
					type: DataTypes.INTEGER,
					allowNull: false,
					defaultValue: 0
				}
			},
			{
				modelName: 'SoftwareLicense',
				tableName: 'software_licenses',
				timestamps: true,
				underscored: true,
				version: true,
				sequelize,
				indexes: [{ fields: ['software_id'] }, { fields: ['status', 'expiration_date'] }]
			}
		)
	}
}
