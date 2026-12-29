import { TicketRoutingModeEnum } from './TicketEnums'
import type {
	LocationGeoContext,
	TicketRoutingRuleDto,
	TicketTemplateDto
} from '../Catalog/domain/entity/TicketCatalog.dto'

export type TicketRoutingMatchReason =
	| 'TEMPLATE_AND_REGION'
	| 'TEMPLATE_AND_ADMIN_REGION'
	| 'CATEGORY_AND_REGION'
	| 'CATEGORY_AND_ADMIN_REGION'
	| 'AREA_AND_REGION'
	| 'AREA_AND_ADMIN_REGION'
	| 'DEFAULT_UNIT'
	| 'CATEGORY_DEFAULT_UNIT'
	| 'UNRESOLVED'

export interface TicketRoutingResolution {
	targetUnidadId: string | null
	matchedRuleId: string | null
	matchedBy: TicketRoutingMatchReason
}

function pickBestRule(rules: TicketRoutingRuleDto[]): TicketRoutingRuleDto | null {
	if (rules.length === 0) return null
	return [...rules].sort((a, b) => a.priority - b.priority)[0]
}

export class TicketRoutingEngine {
	static resolveTargetUnidad({
		template,
		areaId,
		categoryId = null,
		categoryDefaultUnidadId = null,
		locationGeo,
		rules
	}: {
		template: Pick<TicketTemplateDto, 'id' | 'routingMode' | 'defaultUnidadId'>
		areaId: string
		categoryId?: string | null
		categoryDefaultUnidadId?: string | null
		locationGeo?: LocationGeoContext | null
		rules: TicketRoutingRuleDto[]
	}): TicketRoutingResolution {
		const fallbackResolution = (): TicketRoutingResolution => {
			if (template.defaultUnidadId) {
				return {
					targetUnidadId: template.defaultUnidadId,
					matchedRuleId: null,
					matchedBy: 'DEFAULT_UNIT'
				}
			}
			if (categoryDefaultUnidadId) {
				return {
					targetUnidadId: categoryDefaultUnidadId,
					matchedRuleId: null,
					matchedBy: 'CATEGORY_DEFAULT_UNIT'
				}
			}
			return {
				targetUnidadId: null,
				matchedRuleId: null,
				matchedBy: 'UNRESOLVED'
			}
		}

		if (template.routingMode === TicketRoutingModeEnum.FIXED_UNIT) {
			return fallbackResolution()
		}

		const activeRules = rules.filter(rule => rule.isActive)
		const regionId = locationGeo?.regionId ?? null
		const adminRegionId = locationGeo?.administrativeRegionId ?? null

		// 1. templateId + regionId
		if (regionId) {
			const match = pickBestRule(
				activeRules.filter(rule => rule.templateId === template.id && rule.regionId === regionId)
			)
			if (match) {
				return {
					targetUnidadId: match.targetUnidadId,
					matchedRuleId: match.id,
					matchedBy: 'TEMPLATE_AND_REGION'
				}
			}
		}

		// 2. templateId + administrativeRegionId
		if (adminRegionId) {
			const match = pickBestRule(
				activeRules.filter(
					rule =>
						rule.templateId === template.id &&
						!rule.regionId &&
						rule.administrativeRegionId === adminRegionId
				)
			)
			if (match) {
				return {
					targetUnidadId: match.targetUnidadId,
					matchedRuleId: match.id,
					matchedBy: 'TEMPLATE_AND_ADMIN_REGION'
				}
			}
		}

		// 3. categoryId (sin templateId) + regionId
		if (categoryId && regionId) {
			const match = pickBestRule(
				activeRules.filter(
					rule => !rule.templateId && rule.categoryId === categoryId && rule.regionId === regionId
				)
			)
			if (match) {
				return {
					targetUnidadId: match.targetUnidadId,
					matchedRuleId: match.id,
					matchedBy: 'CATEGORY_AND_REGION'
				}
			}
		}

		// 4. categoryId (sin templateId) + administrativeRegionId
		if (categoryId && adminRegionId) {
			const match = pickBestRule(
				activeRules.filter(
					rule =>
						!rule.templateId &&
						rule.categoryId === categoryId &&
						!rule.regionId &&
						rule.administrativeRegionId === adminRegionId
				)
			)
			if (match) {
				return {
					targetUnidadId: match.targetUnidadId,
					matchedRuleId: match.id,
					matchedBy: 'CATEGORY_AND_ADMIN_REGION'
				}
			}
		}

		// 5. areaId (sin templateId ni categoryId) + regionId
		if (regionId) {
			const match = pickBestRule(
				activeRules.filter(
					rule => !rule.templateId && !rule.categoryId && rule.areaId === areaId && rule.regionId === regionId
				)
			)
			if (match) {
				return {
					targetUnidadId: match.targetUnidadId,
					matchedRuleId: match.id,
					matchedBy: 'AREA_AND_REGION'
				}
			}
		}

		// 6. areaId (sin templateId ni categoryId) + administrativeRegionId
		if (adminRegionId) {
			const match = pickBestRule(
				activeRules.filter(
					rule =>
						!rule.templateId &&
						!rule.categoryId &&
						rule.areaId === areaId &&
						!rule.regionId &&
						rule.administrativeRegionId === adminRegionId
				)
			)
			if (match) {
				return {
					targetUnidadId: match.targetUnidadId,
					matchedRuleId: match.id,
					matchedBy: 'AREA_AND_ADMIN_REGION'
				}
			}
		}

		return fallbackResolution()
	}
}
