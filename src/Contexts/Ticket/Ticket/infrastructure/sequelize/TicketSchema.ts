import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type {
	TicketPriorityEnum,
	TicketSlaStatusEnum,
	TicketStatusEnum,
	TicketTypeEnum
} from '../../../domain/TicketEnums'
import type { TicketDto } from '../../domain/entity/Ticket.dto'

export class TicketModel extends Model<TicketDto> implements TicketDto {
	declare id: string
	declare code: string
	declare parentTicketId: string | null
	declare templateId: string
	declare areaId: string
	declare categoryId: string
	declare type: TicketTypeEnum
	declare priority: TicketPriorityEnum
	declare status: TicketStatusEnum
	declare title: string
	declare description: string
	declare reporterUserId: string
	declare affectedEmployeeId: string
	declare assignedUnidadId: string | null
	declare assignedToUserId: string | null
	declare locationId: string | null
	declare locationDetail: string | null
	declare contactPhone: string | null
	declare deviceId: string | null
	declare softwareId: string | null
	declare knownErrorId: string | null
	declare customFields: Record<string, unknown>
	declare firstResponseDueAt: Date | null
	declare firstRespondedAt: Date | null
	declare resolutionDueAt: Date | null
	declare resolvedAt: Date | null
	declare closedAt: Date | null
	declare slaPausedAt: Date | null
	declare slaPausedMinutes: number
	declare slaStatus: TicketSlaStatusEnum
	declare resolutionSummary: string | null
	declare cancellationReason: string | null
	declare autoCloseAt: Date | null
	declare csatRating: number | null
	declare csatComment: string | null
	declare csatExpiresAt: Date | null
	declare resolvedByFirstContact: boolean
	declare version: number
	declare createdAt: Date
	declare updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.Ticket, { as: 'parentTicket', foreignKey: 'parentTicketId' })
		this.belongsTo(models.TicketTemplate, { as: 'template', foreignKey: 'templateId' })
		this.belongsTo(models.TicketArea, { as: 'area', foreignKey: 'areaId' })
		this.belongsTo(models.TicketCategory, { as: 'category', foreignKey: 'categoryId' })
		this.belongsTo(models.User, { as: 'reporterUser', foreignKey: 'reporterUserId' })
		this.belongsTo(models.Employee, { as: 'affectedEmployee', foreignKey: 'affectedEmployeeId' })
		this.belongsTo(models.Unidad, { as: 'assignedUnidad', foreignKey: 'assignedUnidadId' })
		this.belongsTo(models.User, { as: 'assignedToUser', foreignKey: 'assignedToUserId' })
		this.belongsTo(models.Location, { as: 'location', foreignKey: 'locationId' })
		this.belongsTo(models.Device, { as: 'device', foreignKey: 'deviceId' })
		this.belongsTo(models.Software, { as: 'software', foreignKey: 'softwareId' })
		this.belongsTo(models.KnownError, { as: 'knownError', foreignKey: 'knownErrorId' })
		this.hasMany(models.TicketApproval, { as: 'approvals', foreignKey: 'ticketId' })
		this.hasMany(models.TicketComment, { as: 'comments', foreignKey: 'ticketId' })
		this.hasMany(models.TicketAttachment, { as: 'attachments', foreignKey: 'ticketId' })
		this.hasMany(models.TicketChecklistItem, { as: 'checklist', foreignKey: 'ticketId' })
		this.hasMany(models.TicketActivity, { as: 'activities', foreignKey: 'ticketId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				code: { type: DataTypes.STRING(30), allowNull: false, unique: true },
				parentTicketId: { type: DataTypes.UUID, allowNull: true, field: 'parent_ticket_id' },
				templateId: { type: DataTypes.UUID, allowNull: false, field: 'template_id' },
				areaId: { type: DataTypes.UUID, allowNull: false, field: 'area_id' },
				categoryId: { type: DataTypes.UUID, allowNull: false, field: 'category_id' },
				type: { type: DataTypes.STRING(20), allowNull: false },
				priority: { type: DataTypes.STRING(20), allowNull: false },
				status: { type: DataTypes.STRING(30), allowNull: false },
				title: { type: DataTypes.STRING(200), allowNull: false },
				description: { type: DataTypes.TEXT, allowNull: false },
				reporterUserId: { type: DataTypes.UUID, allowNull: false, field: 'reporter_user_id' },
				affectedEmployeeId: { type: DataTypes.UUID, allowNull: false, field: 'affected_employee_id' },
				assignedUnidadId: { type: DataTypes.UUID, allowNull: true, field: 'assigned_unidad_id' },
				assignedToUserId: { type: DataTypes.UUID, allowNull: true, field: 'assigned_to_user_id' },
				locationId: { type: DataTypes.UUID, allowNull: true, field: 'location_id' },
				locationDetail: { type: DataTypes.STRING(200), allowNull: true, field: 'location_detail' },
				contactPhone: { type: DataTypes.STRING(60), allowNull: true, field: 'contact_phone' },
				deviceId: { type: DataTypes.UUID, allowNull: true, field: 'device_id' },
				softwareId: { type: DataTypes.UUID, allowNull: true, field: 'software_id' },
				knownErrorId: { type: DataTypes.UUID, allowNull: true, field: 'known_error_id' },
				customFields: {
					type: DataTypes.JSONB,
					allowNull: false,
					defaultValue: {},
					field: 'custom_fields'
				},
				firstResponseDueAt: { type: DataTypes.DATE, allowNull: true, field: 'first_response_due_at' },
				firstRespondedAt: { type: DataTypes.DATE, allowNull: true, field: 'first_responded_at' },
				resolutionDueAt: { type: DataTypes.DATE, allowNull: true, field: 'resolution_due_at' },
				resolvedAt: { type: DataTypes.DATE, allowNull: true, field: 'resolved_at' },
				closedAt: { type: DataTypes.DATE, allowNull: true, field: 'closed_at' },
				slaPausedAt: { type: DataTypes.DATE, allowNull: true, field: 'sla_paused_at' },
				slaPausedMinutes: {
					type: DataTypes.INTEGER,
					allowNull: false,
					defaultValue: 0,
					field: 'sla_paused_minutes'
				},
				slaStatus: {
					type: DataTypes.STRING(20),
					allowNull: false,
					defaultValue: 'ON_TRACK',
					field: 'sla_status'
				},
				resolutionSummary: { type: DataTypes.TEXT, allowNull: true, field: 'resolution_summary' },
				cancellationReason: { type: DataTypes.TEXT, allowNull: true, field: 'cancellation_reason' },
				autoCloseAt: { type: DataTypes.DATE, allowNull: true, field: 'auto_close_at' },
				csatRating: { type: DataTypes.INTEGER, allowNull: true, field: 'csat_rating' },
				csatComment: { type: DataTypes.TEXT, allowNull: true, field: 'csat_comment' },
				csatExpiresAt: { type: DataTypes.DATE, allowNull: true, field: 'csat_expires_at' },
				resolvedByFirstContact: {
					type: DataTypes.BOOLEAN,
					allowNull: false,
					defaultValue: false,
					field: 'resolved_by_first_contact'
				},
				version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
				createdAt: { type: DataTypes.DATE, allowNull: false, field: 'created_at' },
				updatedAt: { type: DataTypes.DATE, allowNull: false, field: 'updated_at' }
			},
			{
				modelName: 'Ticket',
				tableName: 'tickets',
				underscored: true,
				timestamps: true,
				sequelize,
				indexes: [
					{ name: 'idx_tickets_status', fields: ['status'] },
					{ name: 'idx_tickets_assigned_unidad_id', fields: ['assigned_unidad_id'] },
					{ name: 'idx_tickets_assigned_to_user_id', fields: ['assigned_to_user_id'] },
					{ name: 'idx_tickets_reporter_user_id', fields: ['reporter_user_id'] },
					{ name: 'idx_tickets_affected_employee_id', fields: ['affected_employee_id'] },
					{ name: 'idx_tickets_area_id', fields: ['area_id'] },
					{ name: 'idx_tickets_sla_status', fields: ['sla_status'] },
					{ name: 'idx_tickets_resolution_due_at', fields: ['resolution_due_at'] },
					{ name: 'idx_tickets_auto_close_at', fields: ['auto_close_at'] }
				]
			}
		)
	}
}
