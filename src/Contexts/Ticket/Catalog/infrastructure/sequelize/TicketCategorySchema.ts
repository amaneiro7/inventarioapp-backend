import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { TicketCategoryDto } from '../../domain/entity/TicketCatalog.dto'

export class TicketCategoryModel extends Model<TicketCategoryDto> implements TicketCategoryDto {
	declare id: string
	declare areaId: string
	declare name: string
	declare description: string | null
	declare defaultUnidadId: string | null
	declare isActive: boolean
	declare sortOrder: number
	declare version: number
	declare createdAt: Date
	declare updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.TicketArea, { as: 'area', foreignKey: 'areaId' })
		this.belongsTo(models.Unidad, { as: 'defaultUnidad', foreignKey: 'defaultUnidadId' })
		this.hasMany(models.TicketTemplate, { as: 'templates', foreignKey: 'categoryId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				areaId: { type: DataTypes.UUID, allowNull: false, field: 'area_id' },
				name: { type: DataTypes.STRING(120), allowNull: false },
				description: { type: DataTypes.TEXT, allowNull: true },
				defaultUnidadId: { type: DataTypes.UUID, allowNull: true, field: 'default_unidad_id' },
				isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
				sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'sort_order' },
				version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
			},
			{
				modelName: 'TicketCategory',
				tableName: 'ticket_categories',
				underscored: true,
				timestamps: true,
				sequelize,
				indexes: [
					{
						name: 'idx_ticket_categories_area_name',
						unique: true,
						fields: ['area_id', 'name']
					}
				]
			}
		)
	}
}
