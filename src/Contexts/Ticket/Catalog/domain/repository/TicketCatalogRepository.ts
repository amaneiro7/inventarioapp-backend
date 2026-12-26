import type {
	LocationGeoContext,
	TicketAreaDto,
	TicketCatalogAreaTree,
	TicketCategoryDto,
	TicketRoutingRuleDto,
	TicketTemplateDto,
	UpdateTicketAreaParams,
	UpdateTicketCategoryParams,
	UpdateTicketRoutingRuleParams,
	UpdateTicketTemplateParams
} from '../entity/TicketCatalog.dto'

export abstract class TicketCatalogRepository {
	abstract findCatalogTree(options?: { includeInactive?: boolean }): Promise<TicketCatalogAreaTree[]>

	abstract findAreaById(id: string): Promise<TicketAreaDto | null>
	abstract createArea(area: TicketAreaDto): Promise<TicketAreaDto>
	abstract updateArea(id: string, data: UpdateTicketAreaParams): Promise<TicketAreaDto>
	abstract deleteArea(id: string): Promise<boolean>

	abstract findCategoryById(id: string): Promise<TicketCategoryDto | null>
	abstract createCategory(category: TicketCategoryDto): Promise<TicketCategoryDto>
	abstract updateCategory(id: string, data: UpdateTicketCategoryParams): Promise<TicketCategoryDto>
	abstract deleteCategory(id: string): Promise<boolean>

	abstract findTemplateById(id: string): Promise<TicketTemplateDto | null>
	abstract createTemplate(template: TicketTemplateDto): Promise<TicketTemplateDto>
	abstract updateTemplate(id: string, data: UpdateTicketTemplateParams): Promise<TicketTemplateDto>
	abstract deleteTemplate(id: string): Promise<boolean>

	abstract listRoutingRules(options?: {
		areaId?: string
		categoryId?: string
		templateId?: string
		includeInactive?: boolean
	}): Promise<TicketRoutingRuleDto[]>
	abstract findRoutingRuleById(id: string): Promise<TicketRoutingRuleDto | null>
	abstract createRoutingRule(rule: TicketRoutingRuleDto): Promise<TicketRoutingRuleDto>
	abstract updateRoutingRule(id: string, data: UpdateTicketRoutingRuleParams): Promise<TicketRoutingRuleDto>
	abstract deleteRoutingRule(id: string): Promise<boolean>

	abstract findLocationGeoContext(locationId: string): Promise<LocationGeoContext | null>
}
