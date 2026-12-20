import { DataTypes, Model, type Sequelize } from 'sequelize'
import { type SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { type DeviceDto } from '../../../../Device/Device/domain/dto/Device.dto'
import { type EmployeeDto } from '../../../../employee/Employee/domain/entity/Employee.dto'
import { type UserDto } from '../../../../User/user/domain/entity/User.dto'
import { type SoftwareDto } from '../../../Software/domain/entity/Software.dto'
import { type SoftwareLicenseDto } from '../../../SoftwareLicense/domain/entity/SoftwareLicense.dto'
import { SoftwareAssignmentStatusEnum, type SoftwareAssignmentDto } from '../../domain/entity/SoftwareAssignment.dto'

/**
 * @description Sequelize model for the `software_assignments` table.
 */
export class SoftwareAssignmentModel
	extends Model<
		Omit<
			SoftwareAssignmentDto,
			'software' | 'license' | 'device' | 'employee' | 'assignedByUser' | 'createdAt' | 'updatedAt'
		>
	>
	implements SoftwareAssignmentDto
{
	declare id: string
	declare softwareId: string
	declare softwareLicenseId: string | null
	declare deviceId: string | null
	declare employeeId: string | null
	declare assignedByUserId: string
	declare installedVersion: string | null
	declare status: SoftwareAssignmentStatusEnum
	declare assignedAt: Date
	declare unassignedAt: Date | null
	declare notes: string | null
	declare version: number
	declare software?: SoftwareDto
	declare license?: SoftwareLicenseDto | null
	declare device?: DeviceDto | null
	declare employee?: EmployeeDto | null
	declare assignedByUser?: UserDto
	declare readonly createdAt: Date
	declare readonly updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Software, { as: 'software', foreignKey: 'softwareId' })
		this.belongsTo(models.SoftwareLicense, { as: 'license', foreignKey: 'softwareLicenseId' })
		this.belongsTo(models.Device, { as: 'device', foreignKey: 'deviceId' })
		this.belongsTo(models.Employee, { as: 'employee', foreignKey: 'employeeId' })
		this.belongsTo(models.User, { as: 'assignedByUser', foreignKey: 'assignedByUserId' })
	}

	static initialize(sequelize: Sequelize): void {
		SoftwareAssignmentModel.init(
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
				softwareLicenseId: {
					type: DataTypes.UUID,
					allowNull: true
				},
				deviceId: {
					type: DataTypes.UUID,
					allowNull: true
				},
				employeeId: {
					type: DataTypes.UUID,
					allowNull: true
				},
				assignedByUserId: {
					type: DataTypes.UUID,
					allowNull: false
				},
				installedVersion: {
					type: DataTypes.STRING(80),
					allowNull: true
				},
				status: {
					type: DataTypes.STRING(40),
					allowNull: false,
					defaultValue: SoftwareAssignmentStatusEnum.ACTIVE
				},
				assignedAt: {
					type: DataTypes.DATE,
					allowNull: false
				},
				unassignedAt: {
					type: DataTypes.DATE,
					allowNull: true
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
				modelName: 'SoftwareAssignment',
				tableName: 'software_assignments',
				timestamps: true,
				underscored: true,
				version: true,
				sequelize,
				indexes: [
					{ fields: ['software_id', 'status'] },
					{ fields: ['software_license_id', 'status'] },
					{ fields: ['device_id'] },
					{ fields: ['employee_id'] }
				]
			}
		)
	}
}
