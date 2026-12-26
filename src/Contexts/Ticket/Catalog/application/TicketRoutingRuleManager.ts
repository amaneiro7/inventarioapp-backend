import type { EventBus } from '../../../Shared/domain/event/EventBus'
import { TicketRoutingEngine, type TicketRoutingResolution } from '../../domain/TicketRoutingEngine'
import { TicketRoutingRule } from '../domain/entity/TicketRoutingRule'
import type {
	CreateTicketRoutingRuleParams,
	TicketRoutingRuleDto,
	UpdateTicketRoutingRuleParams
} from '../domain/entity/TicketCatalog.dto'
import {
	TicketCategoryDoesNotExistError,
	TicketRoutingRuleDoesNotExistError,
	TicketTemplateDoesNotExistError
} from '../domain/errors/TicketCatalogErrors'
import type { TicketCatalogRepository } from '../domain/repository/TicketCatalogRepository'

export class TicketRoutingRuleManager {
	private readonly ticketCatalogRepository: TicketCatalogRepository
	private readonly eventBus?: EventBus

	constructor({
		ticketCatalogRepository,
		eventBus
	}: {
		ticketCatalogRepository: TicketCatalogRepository
		eventBus?: EventBus
	}) {
		this.ticketCatalogRepository = ticketCatalogRepository
		this.eventBus = eventBus
	}

	async list(options?: {
		areaId?: string
		templateId?: string
		includeInactive?: boolean
	}): Promise<TicketRoutingRuleDto[]> {
		return this.ticketCatalogRepository.listRoutingRules(options)
	}

	async create(params: CreateTicketRoutingRuleParams): Promise<TicketRoutingRuleDto> {
		const rule = TicketRoutingRule.create(params)
		const created = await this.ticketCatalogRepository.createRoutingRule(rule.toPrimitives())
		await this.eventBus?.publish(rule.pullDomainEvents()).catch(() => undefined)
		return created
	}

	async update(id: string, params: UpdateTicketRoutingRuleParams): Promise<TicketRoutingRuleDto> {
		const existing = await this.ticketCatalogRepository.findRoutingRuleById(id)
		if (!existing) {
			throw new TicketRoutingRuleDoesNotExistError(id)
		}
		const merged = { ...existing, ...params }
		TicketRoutingRule.validateRule({
			areaId: merged.areaId,
			categoryId: merged.categoryId ?? null,
			templateId: merged.templateId,
			regionId: merged.regionId,
			administrativeRegionId: merged.administrativeRegionId,
			targetUnidadId: merged.targetUnidadId
		})
		return this.ticketCatalogRepository.updateRoutingRule(id, params)
	}

	async remove(id: string): Promise<void> {
		const deleted = await this.ticketCatalogRepository.deleteRoutingRule(id)
		if (!deleted) {
			throw new TicketRoutingRuleDoesNotExistError(id)
		}
	}

	async preview({ templateId, locationId }: { templateId: string; locationId?: string | null }): Promise<
		TicketRoutingResolution & {
			locationGeo: Awaited<ReturnType<TicketCatalogRepository['findLocationGeoContext']>>
		}
	> {
		const template = await this.ticketCatalogRepository.findTemplateById(templateId)
		if (!template) {
			throw new TicketTemplateDoesNotExistError(templateId)
		}
		const category = await this.ticketCatalogRepository.findCategoryById(template.categoryId)
		if (!category) {
			throw new TicketCategoryDoesNotExistError(template.categoryId)
		}

		const [rules, locationGeo] = await Promise.all([
			this.ticketCatalogRepository.listRoutingRules({
				areaId: category.areaId,
				categoryId: category.id,
				templateId: template.id,
				includeInactive: false
			}),
			locationId ? this.ticketCatalogRepository.findLocationGeoContext(locationId) : Promise.resolve(null)
		])

		const resolution = TicketRoutingEngine.resolveTargetUnidad({
			template,
			areaId: category.areaId,
			categoryId: category.id,
			categoryDefaultUnidadId: category.defaultUnidadId,
			locationGeo,
			rules
		})

		return {
			...resolution,
			locationGeo
		}
	}
}
