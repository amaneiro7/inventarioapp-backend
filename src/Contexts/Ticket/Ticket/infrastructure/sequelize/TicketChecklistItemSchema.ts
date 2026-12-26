import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { TicketChecklistItemDto } from '../../domain/entity/Ticket.dto'

export class TicketChecklistItemModel extends Model<TicketChecklistItemDto> implements TicketChecklistItemDto {
	declare id: string
	declare ticketId: string
	declare title: string
	declare isCompleted: boolean
	declare completedByUserId: string | null
	declare completedAt: Date | null
	declare position: number
	declare createdAt: Date
	declare updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Ticket, { as: 'ticket', foreignKey: 'ticketId' })
		this.belongsTo(models.User, { as: 'completedByUser', foreignKey: 'completedByUserId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				ticketId: { type: DataTypes.UUID, allowNull: false, field: 'ticket_id' },
				title: { type: DataTypes.STRING(255), allowNull: false },
				isCompleted: {
					type: DataTypes.BOOLEAN,
					allowNull: false,
					defaultValue: false,
					field: 'is_completed'
				},
				completedByUserId: { type: DataTypes.UUID, allowNull: true, field: 'completed_by_user_id' },
				completedAt: { type: DataTypes.DATE, allowNull: true, field: 'completed_at' },
				position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
				createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
				updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' }
			},
			{
				modelName: 'TicketChecklistItem',
				tableName: 'ticket_checklist_items',
				underscored: true,
				timestamps: true,
				sequelize,
				indexes: [{ name: 'idx_ticket_checklist_ticket_position', fields: ['ticket_id', 'position'] }]
			}
		)
	}
}
