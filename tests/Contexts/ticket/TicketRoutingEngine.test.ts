import { TicketRoutingModeEnum } from '../../../src/Contexts/Ticket/domain/TicketEnums'
import { TicketRoutingEngine } from '../../../src/Contexts/Ticket/domain/TicketRoutingEngine'
import type { TicketRoutingRuleDto } from '../../../src/Contexts/Ticket/Catalog/domain/entity/TicketCatalog.dto'

describe('TicketRoutingEngine', () => {
	const rules: TicketRoutingRuleDto[] = [
		{
			id: 'rule-inactive',
			areaId: 'area-ti',
			templateId: 'tpl-pc',
			regionId: 'reg-occ',
			administrativeRegionId: null,
			targetUnidadId: 'unidad-wrong',
			priority: 1,
			isActive: false
		},
		{
			id: 'rule-area-admin',
			areaId: 'area-ti',
			templateId: null,
			regionId: null,
			administrativeRegionId: 'adm-centro',
			targetUnidadId: 'unidad-adm-centro',
			priority: 10,
			isActive: true
		},
		{
			id: 'rule-area-reg',
			areaId: 'area-ti',
			templateId: null,
			regionId: 'reg-occ',
			administrativeRegionId: null,
			targetUnidadId: 'unidad-ti-occ',
			priority: 10,
			isActive: true
		},
		{
			id: 'rule-tpl-admin',
			areaId: 'area-ti',
			templateId: 'tpl-pc',
			regionId: null,
			administrativeRegionId: 'adm-occ',
			targetUnidadId: 'unidad-tpl-adm',
			priority: 10,
			isActive: true
		},
		{
			id: 'rule-tpl-reg',
			areaId: 'area-ti',
			templateId: 'tpl-pc',
			regionId: 'reg-occ',
			administrativeRegionId: null,
			targetUnidadId: 'unidad-tpl-occ',
			priority: 10,
			isActive: true
		}
	]

	it('always routes FIXED_UNIT templates directly to defaultUnidadId', () => {
		const res = TicketRoutingEngine.resolveTargetUnidad({
			template: {
				id: 'tpl-pc',
				routingMode: TicketRoutingModeEnum.FIXED_UNIT,
				defaultUnidadId: 'unidad-sg'
			},
			areaId: 'area-ti',
			locationGeo: { locationId: 'loc-1', regionId: 'reg-occ', administrativeRegionId: 'adm-occ' },
			rules
		})
		expect(res).toEqual({
			targetUnidadId: 'unidad-sg',
			matchedRuleId: null,
			matchedBy: 'DEFAULT_UNIT'
		})
	})

	it('follows BY_REGION specificity cascade and ignores inactive rules', () => {
		const baseTpl = {
			id: 'tpl-pc',
			routingMode: TicketRoutingModeEnum.BY_REGION,
			defaultUnidadId: 'unidad-fallback'
		}

		// 1. template + region wins over everything else (and inactive rule is skipped)
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: baseTpl,
				areaId: 'area-ti',
				locationGeo: { locationId: 'loc-1', regionId: 'reg-occ', administrativeRegionId: 'adm-occ' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-tpl-occ',
			matchedRuleId: 'rule-tpl-reg',
			matchedBy: 'TEMPLATE_AND_REGION'
		})

		// 2. template + administrativeRegion when region has no specific template rule
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: baseTpl,
				areaId: 'area-ti',
				locationGeo: { locationId: 'loc-2', regionId: 'reg-other', administrativeRegionId: 'adm-occ' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-tpl-adm',
			matchedRuleId: 'rule-tpl-admin',
			matchedBy: 'TEMPLATE_AND_ADMIN_REGION'
		})

		// 3. area + region
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: { ...baseTpl, id: 'tpl-other' },
				areaId: 'area-ti',
				locationGeo: { locationId: 'loc-3', regionId: 'reg-occ', administrativeRegionId: 'adm-centro' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-ti-occ',
			matchedRuleId: 'rule-area-reg',
			matchedBy: 'AREA_AND_REGION'
		})

		// 4. area + administrativeRegion
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: { ...baseTpl, id: 'tpl-other' },
				areaId: 'area-ti',
				locationGeo: { locationId: 'loc-4', regionId: 'reg-ccs', administrativeRegionId: 'adm-centro' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-adm-centro',
			matchedRuleId: 'rule-area-admin',
			matchedBy: 'AREA_AND_ADMIN_REGION'
		})

		// 5. Fallback to defaultUnidadId
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: { ...baseTpl, id: 'tpl-other' },
				areaId: 'area-ti',
				locationGeo: { locationId: 'loc-5', regionId: 'reg-none', administrativeRegionId: 'adm-none' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-fallback',
			matchedRuleId: null,
			matchedBy: 'DEFAULT_UNIT'
		})
	})
})
