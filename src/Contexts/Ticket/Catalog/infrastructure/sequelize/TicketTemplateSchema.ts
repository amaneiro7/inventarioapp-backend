import { DataTypes, Model, type Sequelize } from 'sequelize'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import type {
	TicketApproverStrategyEnum,
	TicketPriorityEnum,
	TicketRoutingModeEnum,
	TicketTypeEnum,
	TicketVisibilityScopeEnum
} from '../../../domain/TicketEnums'
import type { TicketFormFieldSchema, TicketTemplateDto } from '../../domain/entity/TicketCatalog.dto'

export class TicketTemplateModel extends Model<TicketTemplateDto> implements TicketTemplateDto {
	declare id: string
	declare categoryId: string
	declare name: string
	declare description: string | null
	declare type: TicketTypeEnum
	declare defaultPriority: TicketPriorityEnum
	declare firstResponseMinutes: number
	declare resolutionMinutes: number
	declare routingMode: TicketRoutingModeEnum
	declare defaultUnidadId: string | null
	declare allowFirstContactResolution: boolean
	declare allowSelfClaim: boolean
	declare allowSelfUnitCreation: boolean
	declare requiresApproval: boolean
	declare approverStrategy: TicketApproverStrategyEnum | null
	declare approverUnidadId: string | null
	declare approverUserId: string | null
	declare visibilityScope: TicketVisibilityScopeEnum
	declare allowedCreatorUnidadIds: string[]
	declare requiresDevice: boolean
	declare requiresLocation: boolean
	declare formSchema: TicketFormFieldSchema[]
	declare defaultChecklist: string[]
	declare suggestedManualIds: string[]
	declare suggestedKnownErrorIds: string[]
	declare isActive: boolean
	declare sortOrder: number
	declare version: number
	declare createdAt: Date
	declare updatedAt: Date

	static associate(models: SequelizeModels): void {
		this.belongsTo(models.TicketCategory, { as: 'category', foreignKey: 'categoryId' })
		this.belongsTo(models.Unidad, { as: 'defaultUnidad', foreignKey: 'defaultUnidadId' })
		this.belongsTo(models.Unidad, { as: 'approverUnidad', foreignKey: 'approverUnidadId' })
		this.belongsTo(models.User, { as: 'approverUser', foreignKey: 'approverUserId' })
		this.hasMany(models.TicketRoutingRule, { as: 'routingRules', foreignKey: 'templateId' })
	}

	static initialize(sequelize: Sequelize): void {
		this.init(
			{
				id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
				categoryId: { type: DataTypes.UUID, allowNull: false, field: 'category_id' },
				name: { type: DataTypes.STRING(150), allowNull: false },
				description: { type: DataTypes.TEXT, allowNull: true },
				type: { type: DataTypes.STRING(20), allowNull: false },
				defaultPriority: { type: DataTypes.STRING(20), allowNull: false, field: 'default_priority' },
				firstResponseMinutes: {
					type: DataTypes.INTEGER,
					allowNull: false,
					field: 'first_response_minutes'
				},
				resolutionMinutes: { type: DataTypes.INTEGER, allowNull: false, field: 'resolution_minutes' },
				routingMode: { type: DataTypes.STRING(20), allowNull: false, field: 'routing_mode' },
				defaultUnidadId: { type: DataTypes.UUID, allowNull: true, field: 'default_unidad_id' },
				allowFirstContactResolution: {
					type: DataTypes.BOOLEAN,
					allowNull: false,
					defaultValue: false,
					field: 'allow_first_contact_resolution'
				},
				allowSelfClaim: {
					type: DataTypes.BOOLEAN,
					allowNull: false,
					defaultValue: true,
					field: 'allow_self_claim'
				},
				allowSelfUnitCreation: {
					type: DataTypes.BOOLEAN,
					allowNull: false,
					defaultValue: false,
					field: 'allow_self_unit_creation'
				},
				requiresApproval: {
					type: DataTypes.BOOLEAN,
					allowNull: false,
					defaultValue: false,
					field: 'requires_approval'
				},
				approverStrategy: { type: DataTypes.STRING(30), allowNull: true, field: 'approver_strategy' },
				approverUnidadId: { type: DataTypes.UUID, allowNull: true, field: 'approver_unidad_id' },
				approverUserId: { type: DataTypes.UUID, allowNull: true, field: 'approver_user_id' },
				visibilityScope: {
					type: DataTypes.STRING(30),
					allowNull: false,
					defaultValue: 'ALL_USERS',
					field: 'visibility_scope'
				},
				allowedCreatorUnidadIds: {
					type: DataTypes.JSONB,
					allowNull: false,
					defaultValue: [],
					field: 'allowed_creator_unidad_ids'
				},
				requiresDevice: {
					type: DataTypes.BOOLEAN,
					allowNull: false,
					defaultValue: false,
					field: 'requires_device'
				},
				requiresLocation: {
					type: DataTypes.BOOLEAN,
					allowNull: false,
					defaultValue: true,
					field: 'requires_location'
				},
				formSchema: {
					type: DataTypes.JSONB,
					allowNull: false,
					defaultValue: [],
					field: 'form_schema'
				},
				defaultChecklist: {
					type: DataTypes.JSONB,
					allowNull: false,
					defaultValue: [],
					field: 'default_checklist'
				},
				suggestedManualIds: {
					type: DataTypes.JSONB,
					allowNull: false,
					defaultValue: [],
					field: 'suggested_manual_ids'
				},
				suggestedKnownErrorIds: {
					type: DataTypes.JSONB,
					allowNull: false,
					defaultValue: [],
					field: 'suggested_known_error_ids'
				},
				isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
				sortOrder: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'sort_order' },
				version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 }
			},
			{
				modelName: 'TicketTemplate',
				tableName: 'ticket_templates',
				underscored: true,
				timestamps: true,
				sequelize,
				indexes: [
					{
						name: 'idx_ticket_templates_category_name',
						unique: true,
						fields: ['category_id', 'name']
					},
					{
						name: 'idx_ticket_templates_visibility_active',
						fields: ['visibility_scope', 'is_active']
					}
				]
			}
		)
	}
}
