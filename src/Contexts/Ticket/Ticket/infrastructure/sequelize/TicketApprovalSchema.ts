import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { TicketApprovalStatusEnum } from '../../../domain/TicketEnums'
import type { TicketApprovalDto } from '../../domain/entity/Ticket.dto'

export class TicketApprovalModel extends Model<TicketApprovalDto> implements TicketApprovalDto {
	declare id: string
	declare ticketId: string
	declare approverUserId: string | null
	declare approverUnidadId: string | null
	declare status: TicketApprovalStatusEnum
	declare comment: string | null
	declare decidedByUserId: string | null
	declare decidedAt: Date | null
	declare createdAt: Date
	declare updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Ticket, { as: 'ticket', foreignKey: 'ticketId' })
		this.belongsTo(models.User, { as: 'approverUser', foreignKey: 'approverUserId' })
		this.belongsTo(models.Unidad, { as: 'approverUnidad', foreignKey: 'approverUnidadId' })
		this.belongsTo(models.User, { as: 'decidedByUser', foreignKey: 'decidedByUserId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				ticketId: { type: DataTypes.UUID, allowNull: false, field: 'ticket_id' },
				approverUserId: { type: DataTypes.UUID, allowNull: true, field: 'approver_user_id' },
				approverUnidadId: { type: DataTypes.UUID, allowNull: true, field: 'approver_unidad_id' },
				status: { type: DataTypes.STRING(20), allowNull: false },
				comment: { type: DataTypes.TEXT, allowNull: true },
				decidedByUserId: { type: DataTypes.UUID, allowNull: true, field: 'decided_by_user_id' },
				decidedAt: { type: DataTypes.DATE, allowNull: true, field: 'decided_at' },
				createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
				updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' }
			},
			{
				modelName: 'TicketApproval',
				tableName: 'ticket_approvals',
				underscored: true,
				timestamps: true,
				sequelize,
				indexes: [{ name: 'idx_ticket_approvals_ticket_status', fields: ['ticket_id', 'status'] }]
			}
		)
	}
}
