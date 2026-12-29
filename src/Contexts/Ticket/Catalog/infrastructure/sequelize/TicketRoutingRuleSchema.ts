import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { TicketRoutingRuleDto } from '../../domain/entity/TicketCatalog.dto'

export class TicketRoutingRuleModel extends Model<TicketRoutingRuleDto> implements TicketRoutingRuleDto {
	declare id: string
	declare areaId: string | null
	declare categoryId: string | null
	declare templateId: string | null
	declare regionId: string | null
	declare administrativeRegionId: string | null
	declare targetUnidadId: string
	declare priority: number
	declare isActive: boolean
	declare createdAt: Date
	declare updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.TicketArea, { as: 'area', foreignKey: 'areaId' })
		this.belongsTo(models.TicketCategory, { as: 'category', foreignKey: 'categoryId' })
		this.belongsTo(models.TicketTemplate, { as: 'template', foreignKey: 'templateId' })
		this.belongsTo(models.Region, { as: 'region', foreignKey: 'regionId' })
		this.belongsTo(models.AdministrativeRegion, {
			as: 'administrativeRegion',
			foreignKey: 'administrativeRegionId'
		})
		this.belongsTo(models.Unidad, { as: 'targetUnidad', foreignKey: 'targetUnidadId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				areaId: { type: DataTypes.UUID, allowNull: true, field: 'area_id' },
				categoryId: { type: DataTypes.UUID, allowNull: true, field: 'category_id' },
				templateId: { type: DataTypes.UUID, allowNull: true, field: 'template_id' },
				regionId: { type: DataTypes.STRING, allowNull: true, field: 'region_id' },
				administrativeRegionId: {
					type: DataTypes.STRING,
					allowNull: true,
					field: 'administrative_region_id'
				},
				targetUnidadId: { type: DataTypes.UUID, allowNull: false, field: 'target_unidad_id' },
				priority: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 10 },
				isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' }
			},
			{
				modelName: 'TicketRoutingRule',
				tableName: 'ticket_routing_rules',
				underscored: true,
				timestamps: true,
				sequelize,
				indexes: [
					{
						name: 'idx_ticket_routing_rules_lookup',
						fields: ['area_id', 'template_id', 'is_active']
					},
					{
						name: 'idx_ticket_routing_rules_category',
						fields: ['category_id', 'is_active']
					}
				]
			}
		)
	}
}
