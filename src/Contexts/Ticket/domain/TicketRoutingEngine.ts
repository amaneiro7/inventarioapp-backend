import { TicketRoutingModeEnum } from './TicketEnums'
import type {
	LocationGeoContext,
	TicketRoutingRuleDto,
	TicketTemplateDto
} from '../Catalog/domain/entity/TicketCatalog.dto'

export type TicketRoutingMatchReason =
	| 'TEMPLATE_AND_REGION'
	| 'TEMPLATE_AND_ADMIN_REGION'
	| 'AREA_AND_REGION'
	| 'AREA_AND_ADMIN_REGION'
	| 'DEFAULT_UNIT'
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
		locationGeo,
		rules
	}: {
		template: Pick<TicketTemplateDto, 'id' | 'routingMode' | 'defaultUnidadId'>
		areaId: string
		locationGeo?: LocationGeoContext | null
		rules: TicketRoutingRuleDto[]
	}): TicketRoutingResolution {
		if (template.routingMode === TicketRoutingModeEnum.FIXED_UNIT) {
			return {
				targetUnidadId: template.defaultUnidadId,
				matchedRuleId: null,
				matchedBy: template.defaultUnidadId ? 'DEFAULT_UNIT' : 'UNRESOLVED'
			}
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

		// 3. areaId (sin templateId) + regionId
		if (regionId) {
			const match = pickBestRule(
				activeRules.filter(rule => !rule.templateId && rule.areaId === areaId && rule.regionId === regionId)
			)
			if (match) {
				return {
					targetUnidadId: match.targetUnidadId,
					matchedRuleId: match.id,
					matchedBy: 'AREA_AND_REGION'
				}
			}
		}

		// 4. areaId (sin templateId) + administrativeRegionId
		if (adminRegionId) {
			const match = pickBestRule(
				activeRules.filter(
					rule =>
						!rule.templateId &&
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

		return {
			targetUnidadId: template.defaultUnidadId,
			matchedRuleId: null,
			matchedBy: template.defaultUnidadId ? 'DEFAULT_UNIT' : 'UNRESOLVED'
		}
	}
}
