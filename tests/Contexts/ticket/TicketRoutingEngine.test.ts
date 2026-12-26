import { TicketRoutingModeEnum } from '../../../src/Contexts/Ticket/domain/TicketEnums'
import { TicketRoutingEngine } from '../../../src/Contexts/Ticket/domain/TicketRoutingEngine'
import type { TicketRoutingRuleDto } from '../../../src/Contexts/Ticket/Catalog/domain/entity/TicketCatalog.dto'

describe('TicketRoutingEngine', () => {
	const rules: TicketRoutingRuleDto[] = [
		{
			id: 'rule-inactive',
			areaId: 'area-ti',
			categoryId: null,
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
			categoryId: null,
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
			categoryId: null,
			templateId: null,
			regionId: 'reg-occ',
			administrativeRegionId: null,
			targetUnidadId: 'unidad-ti-occ',
			priority: 10,
			isActive: true
		},
		{
			id: 'rule-cat-admin',
			areaId: 'area-ti',
			categoryId: 'cat-sw',
			templateId: null,
			regionId: null,
			administrativeRegionId: 'adm-occ',
			targetUnidadId: 'unidad-cat-adm',
			priority: 10,
			isActive: true
		},
		{
			id: 'rule-cat-reg',
			areaId: 'area-ti',
			categoryId: 'cat-sw',
			templateId: null,
			regionId: 'reg-occ',
			administrativeRegionId: null,
			targetUnidadId: 'unidad-cat-occ',
			priority: 10,
			isActive: true
		},
		{
			id: 'rule-tpl-admin',
			areaId: 'area-ti',
			categoryId: null,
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
			categoryId: null,
			templateId: 'tpl-pc',
			regionId: 'reg-occ',
			administrativeRegionId: null,
			targetUnidadId: 'unidad-tpl-occ',
			priority: 10,
			isActive: true
		}
	]

	it('routes FIXED_UNIT templates to template defaultUnidadId or falls back to category defaultUnidadId', () => {
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: {
					id: 'tpl-pc',
					routingMode: TicketRoutingModeEnum.FIXED_UNIT,
					defaultUnidadId: 'unidad-sg'
				},
				areaId: 'area-ti',
				categoryId: 'cat-sw',
				categoryDefaultUnidadId: 'unidad-cat-default',
				locationGeo: { locationId: 'loc-1', regionId: 'reg-occ', administrativeRegionId: 'adm-occ' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-sg',
			matchedRuleId: null,
			matchedBy: 'DEFAULT_UNIT'
		})

		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: {
					id: 'tpl-pc',
					routingMode: TicketRoutingModeEnum.FIXED_UNIT,
					defaultUnidadId: null
				},
				areaId: 'area-ti',
				categoryId: 'cat-sw',
				categoryDefaultUnidadId: 'unidad-cat-default',
				locationGeo: null,
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-cat-default',
			matchedRuleId: null,
			matchedBy: 'CATEGORY_DEFAULT_UNIT'
		})
	})

	it('follows BY_REGION specificity cascade including category rules and category default fallback', () => {
		const baseTpl = {
			id: 'tpl-pc',
			routingMode: TicketRoutingModeEnum.BY_REGION,
			defaultUnidadId: 'unidad-fallback'
		}

		// 1. template + region
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: baseTpl,
				areaId: 'area-ti',
				categoryId: 'cat-sw',
				locationGeo: { locationId: 'loc-1', regionId: 'reg-occ', administrativeRegionId: 'adm-occ' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-tpl-occ',
			matchedRuleId: 'rule-tpl-reg',
			matchedBy: 'TEMPLATE_AND_REGION'
		})

		// 2. template + administrativeRegion
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: baseTpl,
				areaId: 'area-ti',
				categoryId: 'cat-sw',
				locationGeo: { locationId: 'loc-2', regionId: 'reg-other', administrativeRegionId: 'adm-occ' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-tpl-adm',
			matchedRuleId: 'rule-tpl-admin',
			matchedBy: 'TEMPLATE_AND_ADMIN_REGION'
		})

		// 3. category + region
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: { ...baseTpl, id: 'tpl-other' },
				areaId: 'area-ti',
				categoryId: 'cat-sw',
				locationGeo: { locationId: 'loc-3', regionId: 'reg-occ', administrativeRegionId: 'adm-occ' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-cat-occ',
			matchedRuleId: 'rule-cat-reg',
			matchedBy: 'CATEGORY_AND_REGION'
		})

		// 4. category + administrativeRegion
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: { ...baseTpl, id: 'tpl-other' },
				areaId: 'area-ti',
				categoryId: 'cat-sw',
				locationGeo: { locationId: 'loc-4', regionId: 'reg-other', administrativeRegionId: 'adm-occ' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-cat-adm',
			matchedRuleId: 'rule-cat-admin',
			matchedBy: 'CATEGORY_AND_ADMIN_REGION'
		})

		// 5. area + region
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: { ...baseTpl, id: 'tpl-other' },
				areaId: 'area-ti',
				categoryId: 'cat-other',
				locationGeo: { locationId: 'loc-5', regionId: 'reg-occ', administrativeRegionId: 'adm-centro' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-ti-occ',
			matchedRuleId: 'rule-area-reg',
			matchedBy: 'AREA_AND_REGION'
		})

		// 6. area + administrativeRegion
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: { ...baseTpl, id: 'tpl-other' },
				areaId: 'area-ti',
				categoryId: 'cat-other',
				locationGeo: { locationId: 'loc-6', regionId: 'reg-ccs', administrativeRegionId: 'adm-centro' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-adm-centro',
			matchedRuleId: 'rule-area-admin',
			matchedBy: 'AREA_AND_ADMIN_REGION'
		})

		// 7. template defaultUnidadId fallback
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: { ...baseTpl, id: 'tpl-other' },
				areaId: 'area-ti',
				categoryId: 'cat-other',
				categoryDefaultUnidadId: 'unidad-cat-default',
				locationGeo: { locationId: 'loc-7', regionId: 'reg-none', administrativeRegionId: 'adm-none' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-fallback',
			matchedRuleId: null,
			matchedBy: 'DEFAULT_UNIT'
		})

		// 8. category defaultUnidadId fallback when template has no default
		expect(
			TicketRoutingEngine.resolveTargetUnidad({
				template: { ...baseTpl, id: 'tpl-other', defaultUnidadId: null },
				areaId: 'area-ti',
				categoryId: 'cat-other',
				categoryDefaultUnidadId: 'unidad-cat-default',
				locationGeo: { locationId: 'loc-8', regionId: 'reg-none', administrativeRegionId: 'adm-none' },
				rules
			})
		).toEqual({
			targetUnidadId: 'unidad-cat-default',
			matchedRuleId: null,
			matchedBy: 'CATEGORY_DEFAULT_UNIT'
		})
	})
})
