import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { TicketCommentDto } from '../../domain/entity/Ticket.dto'

export class TicketCommentModel extends Model<TicketCommentDto> implements TicketCommentDto {
	declare id: string
	declare ticketId: string
	declare authorUserId: string
	declare body: string
	declare isInternal: boolean
	declare createdAt: Date
	declare updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Ticket, { as: 'ticket', foreignKey: 'ticketId' })
		this.belongsTo(models.User, { as: 'authorUser', foreignKey: 'authorUserId' })
		this.hasMany(models.TicketAttachment, { as: 'attachments', foreignKey: 'commentId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				ticketId: { type: DataTypes.UUID, allowNull: false, field: 'ticket_id' },
				authorUserId: { type: DataTypes.UUID, allowNull: false, field: 'author_user_id' },
				body: { type: DataTypes.TEXT, allowNull: false },
				isInternal: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'is_internal' },
				createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
				updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' }
			},
			{
				modelName: 'TicketComment',
				tableName: 'ticket_comments',
				underscored: true,
				timestamps: true,
				sequelize,
				indexes: [{ name: 'idx_ticket_comments_ticket_created', fields: ['ticket_id', 'created_at'] }]
			}
		)
	}
}
