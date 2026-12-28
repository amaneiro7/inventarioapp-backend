import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { ImportAliasDto } from '../../domain/ImportAlias.dto'
import type { ImportAliasEntityType } from '../../domain/ImportAliasEntityType'

export class ImportAliasModel extends Model<ImportAliasDto> implements ImportAliasDto {
	declare id: string
	declare entityType: ImportAliasEntityType
	declare sourceValue: string
	declare normalizedSource: string
	declare targetId: string
	declare createdBy: string | null
	declare createdAt: Date
	declare updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.User, { as: 'creator', foreignKey: 'createdBy' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: {
					type: DataTypes.UUID,
					primaryKey: true,
					allowNull: false
				},
				entityType: {
					type: DataTypes.STRING(50),
					allowNull: false,
					field: 'entity_type'
				},
				sourceValue: {
					type: DataTypes.STRING(255),
					allowNull: false,
					field: 'source_value'
				},
				normalizedSource: {
					type: DataTypes.STRING(255),
					allowNull: false,
					field: 'normalized_source'
				},
				targetId: {
					type: DataTypes.STRING(100),
					allowNull: false,
					field: 'target_id'
				},
				createdBy: {
					type: DataTypes.UUID,
					allowNull: true,
					field: 'created_by'
				}
			},
			{
				modelName: 'ImportAlias',
				tableName: 'import_aliases',
				underscored: true,
				timestamps: true,
				sequelize,
				indexes: [
					{
						name: 'idx_import_aliases_entity_normalized',
						unique: true,
						fields: ['entity_type', 'normalized_source']
					},
					{
						name: 'idx_import_aliases_entity_type',
						fields: ['entity_type']
					}
				]
			}
		)
	}
}
