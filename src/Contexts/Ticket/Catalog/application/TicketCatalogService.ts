import { ApiError } from '../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../Shared/infrastructure/utils/http-status'
import { UserTypeEnum } from '../../../User/user/domain/valueObject/UserType'
import { TicketVisibilityScopeEnum } from '../../domain/TicketEnums'
import { TicketRoutingEngine, type TicketRoutingResolution } from '../../domain/TicketRoutingEngine'
import { TicketArea, TicketCategory, TicketRoutingRule, TicketTemplate } from '../domain/TicketCatalogEntities'
import type { TicketCatalogRepository } from '../domain/TicketCatalogRepository'
import type {
	CreateTicketAreaParams,
	CreateTicketCategoryParams,
	CreateTicketRoutingRuleParams,
	CreateTicketTemplateParams,
	TicketAreaDto,
	TicketCatalogAreaTree,
	TicketCategoryDto,
	TicketRoutingRuleDto,
	TicketTemplateDto,
	UpdateTicketAreaParams,
	UpdateTicketCategoryParams,
	UpdateTicketRoutingRuleParams,
	UpdateTicketTemplateParams
} from '../domain/TicketCatalog.dto'

export class TicketCatalogService {
	private readonly ticketCatalogRepository: TicketCatalogRepository

	constructor({ ticketCatalogRepository }: { ticketCatalogRepository: TicketCatalogRepository }) {
		this.ticketCatalogRepository = ticketCatalogRepository
	}

	async getPortalCatalog({
		userType,
		unidadId = null,
		isAdmin = false
	}: {
		userType: UserTypeEnum | string
		unidadId?: string | null
		isAdmin?: boolean
	}): Promise<TicketCatalogAreaTree[]> {
		const tree = await this.ticketCatalogRepository.findCatalogTree({ includeInactive: false })
		const isInternalUser = userType === UserTypeEnum.STAFF || userType === UserTypeEnum.SYSTEM || isAdmin

		const result: TicketCatalogAreaTree[] = []
		for (const area of tree) {
			const categories = []
			for (const category of area.categories) {
				const templates = category.templates.filter(tpl => {
					if (isAdmin) return true
					if (tpl.visibilityScope === TicketVisibilityScopeEnum.ALL_USERS) {
						return true
					}
					if (tpl.visibilityScope === TicketVisibilityScopeEnum.INTERNAL_ONLY) {
						return isInternalUser
					}
					if (tpl.visibilityScope === TicketVisibilityScopeEnum.RESTRICTED_UNITS) {
						return Boolean(unidadId && tpl.allowedCreatorUnidadIds.includes(unidadId))
					}
					return false
				})
				if (templates.length > 0) {
					categories.push({ ...category, templates })
				}
			}
			if (categories.length > 0) {
				result.push({ ...area, categories })
			}
		}

		return result
	}

	async getAdminCatalog(): Promise<{
		areas: TicketCatalogAreaTree[]
		routingRules: TicketRoutingRuleDto[]
	}> {
		const [areas, routingRules] = await Promise.all([
			this.ticketCatalogRepository.findCatalogTree({ includeInactive: true }),
			this.ticketCatalogRepository.listRoutingRules({ includeInactive: true })
		])
		return { areas, routingRules }
	}

	async createArea(params: CreateTicketAreaParams): Promise<TicketAreaDto> {
		const area = TicketArea.create(params)
		return this.ticketCatalogRepository.createArea(area)
	}

	async updateArea(id: string, params: UpdateTicketAreaParams): Promise<TicketAreaDto> {
		return this.ticketCatalogRepository.updateArea(id, params)
	}

	async deleteArea(id: string): Promise<void> {
		const deleted = await this.ticketCatalogRepository.deleteArea(id)
		if (!deleted) {
			throw new ApiError(httpStatus[404].statusCode, `El área de tickets <${id}> no existe.`)
		}
	}

	async createCategory(params: CreateTicketCategoryParams): Promise<TicketCategoryDto> {
		const category = TicketCategory.create(params)
		return this.ticketCatalogRepository.createCategory(category)
	}

	async updateCategory(id: string, params: UpdateTicketCategoryParams): Promise<TicketCategoryDto> {
		return this.ticketCatalogRepository.updateCategory(id, params)
	}

	async deleteCategory(id: string): Promise<void> {
		const deleted = await this.ticketCatalogRepository.deleteCategory(id)
		if (!deleted) {
			throw new ApiError(httpStatus[404].statusCode, `La categoría de tickets <${id}> no existe.`)
		}
	}

	async createTemplate(params: CreateTicketTemplateParams): Promise<TicketTemplateDto> {
		const template = TicketTemplate.create(params)
		return this.ticketCatalogRepository.createTemplate(template)
	}

	async updateTemplate(id: string, params: UpdateTicketTemplateParams): Promise<TicketTemplateDto> {
		return this.ticketCatalogRepository.updateTemplate(id, params)
	}

	async deleteTemplate(id: string): Promise<void> {
		const deleted = await this.ticketCatalogRepository.deleteTemplate(id)
		if (!deleted) {
			throw new ApiError(httpStatus[404].statusCode, `La plantilla de tickets <${id}> no existe.`)
		}
	}

	async listRoutingRules(options?: {
		areaId?: string
		templateId?: string
		includeInactive?: boolean
	}): Promise<TicketRoutingRuleDto[]> {
		return this.ticketCatalogRepository.listRoutingRules(options)
	}

	async createRoutingRule(params: CreateTicketRoutingRuleParams): Promise<TicketRoutingRuleDto> {
		const rule = TicketRoutingRule.create(params)
		return this.ticketCatalogRepository.createRoutingRule(rule)
	}

	async updateRoutingRule(id: string, params: UpdateTicketRoutingRuleParams): Promise<TicketRoutingRuleDto> {
		const existing = await this.ticketCatalogRepository.findRoutingRuleById(id)
		if (!existing) {
			throw new ApiError(httpStatus[404].statusCode, `La regla de enrutamiento <${id}> no existe.`)
		}
		const merged = { ...existing, ...params }
		TicketRoutingRule.validateRule({
			areaId: merged.areaId,
			templateId: merged.templateId,
			regionId: merged.regionId,
			administrativeRegionId: merged.administrativeRegionId,
			targetUnidadId: merged.targetUnidadId
		})
		return this.ticketCatalogRepository.updateRoutingRule(id, params)
	}

	async deleteRoutingRule(id: string): Promise<void> {
		const deleted = await this.ticketCatalogRepository.deleteRoutingRule(id)
		if (!deleted) {
			throw new ApiError(httpStatus[404].statusCode, `La regla de enrutamiento <${id}> no existe.`)
		}
	}

	async previewRouting({
		templateId,
		locationId
	}: {
		templateId: string
		locationId?: string | null
	}): Promise<
		TicketRoutingResolution & {
			locationGeo: Awaited<ReturnType<TicketCatalogRepository['findLocationGeoContext']>>
		}
	> {
		const template = await this.ticketCatalogRepository.findTemplateById(templateId)
		if (!template) {
			throw new ApiError(httpStatus[404].statusCode, `La plantilla de tickets <${templateId}> no existe.`)
		}
		const category = await this.ticketCatalogRepository.findCategoryById(template.categoryId)
		if (!category) {
			throw new ApiError(
				httpStatus[404].statusCode,
				`La categoría <${template.categoryId}> de la plantilla no existe.`
			)
		}

		const [rules, locationGeo] = await Promise.all([
			this.ticketCatalogRepository.listRoutingRules({
				areaId: category.areaId,
				templateId: template.id,
				includeInactive: false
			}),
			locationId ? this.ticketCatalogRepository.findLocationGeoContext(locationId) : Promise.resolve(null)
		])

		const resolution = TicketRoutingEngine.resolveTargetUnidad({
			template,
			areaId: category.areaId,
			locationGeo,
			rules
		})

		return {
			...resolution,
			locationGeo
		}
	}
}
