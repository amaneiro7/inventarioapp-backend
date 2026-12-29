import type {
	TicketApproverStrategyEnum,
	TicketPriorityEnum,
	TicketRoutingModeEnum,
	TicketTypeEnum,
	TicketVisibilityScopeEnum
} from '../../../domain/TicketEnums'

export interface TicketFormFieldSchema {
	key: string
	label: string
	type: 'text' | 'textarea' | 'number' | 'date' | 'select' | 'boolean'
	required?: boolean
	options?: string[]
	placeholder?: string
}

export interface TicketAreaDto {
	id: string
	name: string
	code: string
	description: string | null
	icon: string | null
	isActive: boolean
	sortOrder: number
	version: number
	createdAt?: Date
	updatedAt?: Date
}

export interface TicketCategoryDto {
	id: string
	areaId: string
	name: string
	description: string | null
	defaultUnidadId: string | null
	isActive: boolean
	sortOrder: number
	version: number
	createdAt?: Date
	updatedAt?: Date
}

export interface TicketTemplateDto {
	id: string
	categoryId: string
	name: string
	description: string | null
	type: TicketTypeEnum
	defaultPriority: TicketPriorityEnum
	firstResponseMinutes: number
	resolutionMinutes: number
	routingMode: TicketRoutingModeEnum
	defaultUnidadId: string | null
	allowFirstContactResolution: boolean
	allowSelfClaim: boolean
	allowSelfUnitCreation: boolean
	requiresApproval: boolean
	approverStrategy: TicketApproverStrategyEnum | null
	approverUnidadId: string | null
	approverUserId: string | null
	visibilityScope: TicketVisibilityScopeEnum
	allowedCreatorUnidadIds: string[]
	requiresDevice: boolean
	requiresLocation: boolean
	formSchema: TicketFormFieldSchema[]
	defaultChecklist: string[]
	suggestedManualIds: string[]
	suggestedKnownErrorIds: string[]
	isActive: boolean
	sortOrder: number
	version: number
	createdAt?: Date
	updatedAt?: Date
}

export interface TicketRoutingRuleDto {
	id: string
	areaId: string | null
	categoryId: string | null
	templateId: string | null
	regionId: string | null
	administrativeRegionId: string | null
	targetUnidadId: string
	priority: number
	isActive: boolean
	createdAt?: Date
	updatedAt?: Date
}

export interface TicketCatalogCategoryNode extends TicketCategoryDto {
	templates: TicketTemplateDto[]
}

export interface TicketCatalogAreaTree extends TicketAreaDto {
	categories: TicketCatalogCategoryNode[]
}

export interface LocationGeoContext {
	locationId: string
	regionId: string | null
	administrativeRegionId: string | null
}

export interface CreateTicketAreaParams {
	name: string
	code: string
	description?: string | null
	icon?: string | null
	isActive?: boolean
	sortOrder?: number
}

export interface UpdateTicketAreaParams extends Partial<CreateTicketAreaParams> {
	version?: number
}

export interface CreateTicketCategoryParams {
	areaId: string
	name: string
	description?: string | null
	defaultUnidadId?: string | null
	isActive?: boolean
	sortOrder?: number
}

export interface UpdateTicketCategoryParams extends Partial<CreateTicketCategoryParams> {
	version?: number
}

export interface CreateTicketTemplateParams {
	categoryId: string
	name: string
	description?: string | null
	type: TicketTypeEnum | string
	defaultPriority: TicketPriorityEnum | string
	firstResponseMinutes: number
	resolutionMinutes: number
	routingMode: TicketRoutingModeEnum | string
	defaultUnidadId?: string | null
	allowFirstContactResolution?: boolean
	allowSelfClaim?: boolean
	allowSelfUnitCreation?: boolean
	requiresApproval?: boolean
	approverStrategy?: TicketApproverStrategyEnum | string | null
	approverUnidadId?: string | null
	approverUserId?: string | null
	visibilityScope?: TicketVisibilityScopeEnum | string
	allowedCreatorUnidadIds?: string[]
	requiresDevice?: boolean
	requiresLocation?: boolean
	formSchema?: TicketFormFieldSchema[]
	defaultChecklist?: string[]
	suggestedManualIds?: string[]
	suggestedKnownErrorIds?: string[]
	isActive?: boolean
	sortOrder?: number
}

export interface UpdateTicketTemplateParams extends Partial<CreateTicketTemplateParams> {
	version?: number
}

export interface CreateTicketRoutingRuleParams {
	areaId?: string | null
	categoryId?: string | null
	templateId?: string | null
	regionId?: string | null
	administrativeRegionId?: string | null
	targetUnidadId: string
	priority?: number
	isActive?: boolean
}

export type UpdateTicketRoutingRuleParams = Partial<CreateTicketRoutingRuleParams>
