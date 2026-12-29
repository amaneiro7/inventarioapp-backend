import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type { TicketActivityTypeEnum } from '../../../domain/TicketEnums'
import type { TicketActivityDto } from '../../domain/entity/Ticket.dto'

export class TicketActivityModel extends Model<TicketActivityDto> implements TicketActivityDto {
	declare id: string
	declare ticketId: string
	declare actorUserId: string | null
	declare activityType: TicketActivityTypeEnum
	declare description: string
	declare metadata: Record<string, unknown>
	declare createdAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Ticket, { as: 'ticket', foreignKey: 'ticketId' })
		this.belongsTo(models.User, { as: 'actorUser', foreignKey: 'actorUserId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				ticketId: { type: DataTypes.UUID, allowNull: false, field: 'ticket_id' },
				actorUserId: { type: DataTypes.UUID, allowNull: true, field: 'actor_user_id' },
				activityType: { type: DataTypes.STRING(40), allowNull: false, field: 'activity_type' },
				description: { type: DataTypes.TEXT, allowNull: false },
				metadata: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
				createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' }
			},
			{
				modelName: 'TicketActivity',
				tableName: 'ticket_activities',
				underscored: true,
				timestamps: true,
				updatedAt: false,
				sequelize,
				indexes: [{ name: 'idx_ticket_activities_ticket_created', fields: ['ticket_id', 'created_at'] }]
			}
		)
	}
}
