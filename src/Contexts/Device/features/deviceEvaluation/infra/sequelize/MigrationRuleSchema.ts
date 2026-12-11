import { DataTypes, Model } from 'sequelize'
import type {
	BelongsToManyAddAssociationsMixin,
	BelongsToManySetAssociationsMixin,
	BelongsToManyGetAssociationsMixin,
	Sequelize,
	BelongsToManyRemoveAssociationsMixin
} from 'sequelize'
import type { MigrationRuleDto } from '../../domain/entity/MigrationRule.dto'
import type { MigrationRuleId } from '../../domain/valueObject/MigrationRuleId'
import type { ProcessorModel } from '../../../../../Features/Processor/infrastructure/sequelize/ProcessorSchema'
import type { ProcessorId } from '../../../../../Features/Processor/domain/valueObject/ProcessorId'
import type { Primitives } from '../../../../../Shared/domain/value-object/Primitives'
import type { ProcessorDto } from '../../../../../Features/Processor/domain/entity/Processor.dto'
import type { SequelizeModels } from '../../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { MigrationRuleMinRamGb } from '../../domain/valueObject/MigrationRuleMinRamGb'
import type { MigrationRuleIsActive } from '../../domain/valueObject/MigrationRuleIsActive'
import type { MigrationRuleMinDiskGb } from '../../domain/valueObject/MigrationRuleMinDiskGb'
import type { OperatingSystemId } from '../../../../../Features/OperatingSystem/OperatingSystem/domain/valueObject/OperatingSystemId'
import type { OperatingSystemDto } from '../../../../../Features/OperatingSystem/OperatingSystem/domain/entity/OperatingSystem.dto'
import type { OperatingSystemModel } from '../../../../../Features/OperatingSystem/OperatingSystem/infraesructure/sequelize/OperatingSystemSchema'

/**
 * @description Sequelize model for the `MigrationRule` entity.
 */
export class MigrationRuleModel
	extends Model<Omit<MigrationRuleDto, 'approvedProcessors' | 'approvedOperatingSystems'>>
	implements MigrationRuleDto
{
	declare id: Primitives<MigrationRuleId>
	declare minRamGb: Primitives<MigrationRuleMinRamGb>
	declare minDiskGb: Primitives<MigrationRuleMinDiskGb>
	declare isActive: Primitives<MigrationRuleIsActive>
	declare parentId: Primitives<MigrationRuleId> | null
	declare approvedProcessors: Primitives<ProcessorId>[] & Omit<ProcessorDto, 'MigrationRules'>[]
	declare approvedOperatingSystems: Primitives<OperatingSystemId>[] & Omit<OperatingSystemDto, 'MigrationRules'>[]

	// Association Mixins Processor
	declare getApprovedProcessors: BelongsToManyGetAssociationsMixin<ProcessorModel>
	declare addApprovedProcessor: BelongsToManyAddAssociationsMixin<ProcessorModel, Primitives<ProcessorId>>
	declare setApprovedProcessors: BelongsToManySetAssociationsMixin<ProcessorModel, Primitives<ProcessorId>>
	declare removeApprovedProcessor: BelongsToManyRemoveAssociationsMixin<ProcessorModel, Primitives<ProcessorId>>
	// Association Mixins OperatingSystem
	declare getApprovedOperatingSystems: BelongsToManyGetAssociationsMixin<OperatingSystemModel>
	declare addApprovedOperatingSystem: BelongsToManyAddAssociationsMixin<
		OperatingSystemModel,
		Primitives<OperatingSystemId>
	>
	declare setApprovedOperatingSystems: BelongsToManySetAssociationsMixin<
		OperatingSystemModel,
		Primitives<OperatingSystemId>
	>
	declare removeApprovedOperatingSystem: BelongsToManyRemoveAssociationsMixin<
		OperatingSystemModel,
		Primitives<OperatingSystemId>
	>

	static associate(models: SequelizeModels): void {
		this.belongsToMany(models.Processor, {
			as: 'approvedProcessors',
			through: 'processors_migration_rules',
			foreignKey: 'migrationRuleId',
			otherKey: 'processorId'
		})
		this.belongsToMany(models.OperatingSystemVersion, {
			as: 'approvedOperatingSystems',
			through: 'operating_systems_migration_rules',
			foreignKey: 'migrationRuleId',
			otherKey: 'operatingSystemId'
		})
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				minDiskGb: {
					type: DataTypes.INTEGER,
					allowNull: false,
					field: 'min_disk_gb'
				},
				minRamGb: {
					type: DataTypes.INTEGER,
					allowNull: false,
					field: 'min_ram_gb'
				},
				isActive: {
					type: DataTypes.BOOLEAN,
					defaultValue: true
				}
			},
			{
				modelName: 'MigrationRule',
				tableName: 'migration_rules',
				timestamps: true,
				underscored: true,
				paranoid: true,
				sequelize,
				indexes: [
					{
						unique: true,
						fields: ['is_active'],
						where: {
							is_active: true,
							deleted_at: null
						},
						name: 'unique_active_migration_rule'
					}
				]
			}
		)
	}
}
