import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { TicketAreaDto } from '../../domain/entity/TicketCatalog.dto'

export class TicketAreaModel extends Model<TicketAreaDto> implements TicketAreaDto {
	declare id: string
	declare name: string
	declare code: string
	declare description: string | null
	declare icon: string | null
	declare isActive: boolean
	declare sortOrder: number
	declare version: number
	declare createdAt: Date
	declare updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.hasMany(models.TicketCategory, { as: 'categories', foreignKey: 'areaId' })
		this.hasMany(models.TicketRoutingRule, { as: 'routingRules', foreignKey: 'areaId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				name: { type: DataTypes.STRING(120), allowNull: false, unique: true },
				code: { type: DataTypes.STRING(30), allowNull: false, unique: true },
				description: { type: DataTypes.TEXT, allowNull: true },
				icon: { type: DataTypes.STRING(60), allowNull: true },
				isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
				sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'sort_order' },
				version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
			},
			{
				modelName: 'TicketArea',
				tableName: 'ticket_areas',
				underscored: true,
				timestamps: true,
				sequelize
			}
		)
	}
}
