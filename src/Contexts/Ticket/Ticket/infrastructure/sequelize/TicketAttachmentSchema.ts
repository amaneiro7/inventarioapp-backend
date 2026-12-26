import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { TicketAttachmentDto } from '../../domain/entity/Ticket.dto'

export class TicketAttachmentModel extends Model<TicketAttachmentDto> implements TicketAttachmentDto {
	declare id: string
	declare ticketId: string
	declare commentId: string | null
	declare uploadedByUserId: string
	declare originalName: string
	declare storedPath: string
	declare mimeType: string
	declare sizeBytes: number
	declare createdAt: Date
	declare updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Ticket, { as: 'ticket', foreignKey: 'ticketId' })
		this.belongsTo(models.TicketComment, { as: 'comment', foreignKey: 'commentId' })
		this.belongsTo(models.User, { as: 'uploadedByUser', foreignKey: 'uploadedByUserId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				ticketId: { type: DataTypes.UUID, allowNull: false, field: 'ticket_id' },
				commentId: { type: DataTypes.UUID, allowNull: true, field: 'comment_id' },
				uploadedByUserId: { type: DataTypes.UUID, allowNull: false, field: 'uploaded_by_user_id' },
				originalName: { type: DataTypes.STRING(255), allowNull: false, field: 'original_name' },
				storedPath: { type: DataTypes.STRING(500), allowNull: false, field: 'stored_path' },
				mimeType: { type: DataTypes.STRING(120), allowNull: false, field: 'mime_type' },
				sizeBytes: { type: DataTypes.INTEGER, allowNull: false, field: 'size_bytes' },
				createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
				updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' }
			},
			{
				modelName: 'TicketAttachment',
				tableName: 'ticket_attachments',
				underscored: true,
				timestamps: true,
				sequelize,
				indexes: [{ name: 'idx_ticket_attachments_ticket_id', fields: ['ticket_id'] }]
			}
		)
	}
}
