import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { RegionId } from '../../../../Location/Region/domain/valueObject/RegionId'
import { AdministrativeRegionId } from '../../../../Location/AdministrativeRegion/domain/valueObject/AdministrativeRegionId'
import { UnidadId } from '../../../../employee/Unidad/domain/valueObject/UnidadId'
import { TicketRoutingRuleId } from '../valueObject/TicketRoutingRuleId'
import { TicketAreaId } from '../valueObject/TicketAreaId'
import { TicketCategoryId } from '../valueObject/TicketCategoryId'
import { TicketTemplateId } from '../valueObject/TicketTemplateId'
import { TicketRoutingRuleCreatedDomainEvent } from '../event/TicketCatalogEvents'
import type { CreateTicketRoutingRuleParams, TicketRoutingRuleDto } from './TicketCatalog.dto'

export class TicketRoutingRule extends AggregateRoot {
	constructor(
		private readonly id: TicketRoutingRuleId,
		private areaId: TicketAreaId | null,
		private categoryId: TicketCategoryId | null,
		private templateId: TicketTemplateId | null,
		private regionId: RegionId | null,
		private administrativeRegionId: AdministrativeRegionId | null,
		private targetUnidadId: UnidadId,
		private priority: number,
		private isActive: boolean,
		private readonly createdAt: Date,
		private updatedAt: Date
	) {
		super()
	}

	static validateRule(rule: {
		areaId: string | null
		categoryId: string | null
		templateId: string | null
		regionId: string | null
		administrativeRegionId: string | null
		targetUnidadId: string
	}): void {
		if (!rule.areaId && !rule.categoryId && !rule.templateId) {
			throw new InvalidArgumentError('La regla debe especificar al menos areaId, categoryId o templateId.')
		}
		if (!rule.regionId && !rule.administrativeRegionId) {
			throw new InvalidArgumentError('La regla debe especificar al menos regionId o administrativeRegionId.')
		}
		if (!rule.targetUnidadId) {
			throw new InvalidArgumentError('El campo targetUnidadId es obligatorio.')
		}
	}

	static create(params: CreateTicketRoutingRuleParams): TicketRoutingRule {
		const id = TicketRoutingRuleId.random()
		const areaId = params.areaId?.trim() ? new TicketAreaId(params.areaId.trim()) : null
		const categoryId = params.categoryId?.trim() ? new TicketCategoryId(params.categoryId.trim()) : null
		const templateId = params.templateId?.trim() ? new TicketTemplateId(params.templateId.trim()) : null
		const regionId = params.regionId?.trim() ? new RegionId(params.regionId.trim()) : null
		const administrativeRegionId = params.administrativeRegionId?.trim()
			? new AdministrativeRegionId(params.administrativeRegionId.trim())
			: null
		const targetUnidadId = new UnidadId(params.targetUnidadId)
		const priority = Number.isInteger(params.priority) ? Number(params.priority) : 10
		const now = new Date()

		TicketRoutingRule.validateRule({
			areaId: areaId?.value ?? null,
			categoryId: categoryId?.value ?? null,
			templateId: templateId?.value ?? null,
			regionId: regionId?.value ?? null,
			administrativeRegionId: administrativeRegionId?.value ?? null,
			targetUnidadId: targetUnidadId.value
		})

		const rule = new TicketRoutingRule(
			id,
			areaId,
			categoryId,
			templateId,
			regionId,
			administrativeRegionId,
			targetUnidadId,
			priority,
			params.isActive ?? true,
			now,
			now
		)

		rule.record(
			new TicketRoutingRuleCreatedDomainEvent({
				aggregateId: id.value,
				targetUnidadId: targetUnidadId.value,
				areaId: areaId?.value ?? null,
				templateId: templateId?.value ?? null
			})
		)

		return rule
	}

	static fromPrimitives(dto: TicketRoutingRuleDto): TicketRoutingRule {
		return new TicketRoutingRule(
			new TicketRoutingRuleId(dto.id),
			dto.areaId ? new TicketAreaId(dto.areaId) : null,
			dto.categoryId ? new TicketCategoryId(dto.categoryId) : null,
			dto.templateId ? new TicketTemplateId(dto.templateId) : null,
			dto.regionId ? new RegionId(dto.regionId) : null,
			dto.administrativeRegionId ? new AdministrativeRegionId(dto.administrativeRegionId) : null,
			new UnidadId(dto.targetUnidadId),
			dto.priority,
			dto.isActive,
			dto.createdAt ? new Date(dto.createdAt) : new Date(),
			dto.updatedAt ? new Date(dto.updatedAt) : new Date()
		)
	}

	toPrimitives(): TicketRoutingRuleDto {
		return {
			id: this.id.value,
			areaId: this.areaId?.value ?? null,
			categoryId: this.categoryId?.value ?? null,
			templateId: this.templateId?.value ?? null,
			regionId: this.regionId?.value ?? null,
			administrativeRegionId: this.administrativeRegionId?.value ?? null,
			targetUnidadId: this.targetUnidadId.value,
			priority: this.priority,
			isActive: this.isActive,
			createdAt: this.createdAt,
			updatedAt: this.updatedAt
		}
	}
}
