import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import {
	TicketApproverStrategyEnum,
	TicketPriorityEnum,
	TicketRoutingModeEnum,
	TicketTypeEnum,
	TicketVisibilityScopeEnum
} from '../../../src/Contexts/Ticket/domain/TicketEnums'
import { TicketTemplate } from '../../../src/Contexts/Ticket/Catalog/domain/entity/TicketTemplate'
import { TicketArea } from '../../../src/Contexts/Ticket/Catalog/domain/entity/TicketArea'
import { TicketCategory } from '../../../src/Contexts/Ticket/Catalog/domain/entity/TicketCategory'
import { TicketRoutingRule } from '../../../src/Contexts/Ticket/Catalog/domain/entity/TicketRoutingRule'
import { TicketAreaCode } from '../../../src/Contexts/Ticket/Catalog/domain/valueObject/TicketAreaCode'
import { TicketSlaMinutes } from '../../../src/Contexts/Ticket/Catalog/domain/valueObject/TicketSlaMinutes'
import { TicketPortalCatalogFinder } from '../../../src/Contexts/Ticket/Catalog/application/TicketPortalCatalogFinder'
import { TicketRoutingRuleManager } from '../../../src/Contexts/Ticket/Catalog/application/TicketRoutingRuleManager'
import type { TicketCatalogRepository } from '../../../src/Contexts/Ticket/Catalog/domain/repository/TicketCatalogRepository'
import type { TicketCatalogAreaTree } from '../../../src/Contexts/Ticket/Catalog/domain/entity/TicketCatalog.dto'

const AREA_TI_ID = '11111111-1111-4111-8111-111111111111'
const CAT_1_ID = '22222222-2222-4222-8222-111111111111'
const TPL_PUBLIC_ID = '33333333-3333-4333-8333-111111111111'
const TPL_INTERNAL_ID = '33333333-3333-4333-8333-222222222222'
const TPL_SECURITY_ID = '33333333-3333-4333-8333-333333333333'
const UNIT_DEFAULT_ID = '44444444-4444-4444-8444-111111111111'
const UNIT_SECURITY_ID = '44444444-4444-4444-8444-222222222222'
const UNIT_TI_OCC_ID = '44444444-4444-4444-8444-333333333333'

function makeSampleTree(): TicketCatalogAreaTree[] {
	const baseTpl = {
		categoryId: CAT_1_ID,
		description: null,
		type: TicketTypeEnum.REQUEST,
		defaultPriority: TicketPriorityEnum.MEDIUM,
		firstResponseMinutes: 60,
		resolutionMinutes: 480,
		routingMode: TicketRoutingModeEnum.BY_REGION,
		defaultUnidadId: UNIT_DEFAULT_ID,
		allowFirstContactResolution: false,
		allowSelfClaim: true,
		allowSelfUnitCreation: false,
		requiresApproval: false,
		approverStrategy: null,
		approverUnidadId: null,
		approverUserId: null,
		requiresDevice: false,
		requiresLocation: true,
		formSchema: [],
		defaultChecklist: [],
		suggestedManualIds: [],
		suggestedKnownErrorIds: [],
		isActive: true,
		sortOrder: 1,
		version: 0
	}

	return [
		{
			id: AREA_TI_ID,
			name: 'TI',
			code: 'TI',
			description: null,
			icon: 'monitor',
			isActive: true,
			sortOrder: 1,
			version: 0,
			categories: [
				{
					id: CAT_1_ID,
					areaId: AREA_TI_ID,
					name: 'General',
					description: null,
					defaultUnidadId: null,
					isActive: true,
					sortOrder: 1,
					version: 0,
					templates: [
						{
							...baseTpl,
							id: TPL_PUBLIC_ID,
							name: 'Falla PC',
							visibilityScope: TicketVisibilityScopeEnum.ALL_USERS,
							allowedCreatorUnidadIds: []
						},
						{
							...baseTpl,
							id: TPL_INTERNAL_ID,
							name: 'Solo Helpdesk',
							visibilityScope: TicketVisibilityScopeEnum.INTERNAL_ONLY,
							allowedCreatorUnidadIds: []
						},
						{
							...baseTpl,
							id: TPL_SECURITY_ID,
							name: 'Nuevo Ingreso',
							visibilityScope: TicketVisibilityScopeEnum.RESTRICTED_UNITS,
							allowedCreatorUnidadIds: [UNIT_SECURITY_ID]
						}
					]
				}
			]
		}
	]
}

describe('TicketCatalog use cases, Value Objects & AggregateRoots', () => {
	it('validates catalog Value Objects and records TicketAreaCreatedDomainEvent', () => {
		expect(() => new TicketAreaCode('bad code!')).toThrow(InvalidArgumentError)
		expect(new TicketAreaCode('ti_occ').value).toBe('TI_OCC')
		expect(() => new TicketSlaMinutes(0)).toThrow(InvalidArgumentError)
		expect(() => new TicketSlaMinutes(1.5)).toThrow(InvalidArgumentError)

		const area = TicketArea.create({ name: 'Redes', code: 'red' })
		expect(area.toPrimitives().code).toBe('RED')
		expect(area.pullDomainEvents()).toHaveLength(1)

		const category = TicketCategory.create({
			areaId: AREA_TI_ID,
			name: 'Infraestructura',
			defaultUnidadId: UNIT_DEFAULT_ID
		})
		expect(category.toPrimitives().defaultUnidadId).toBe(UNIT_DEFAULT_ID)

		const rule = TicketRoutingRule.create({
			categoryId: CAT_1_ID,
			regionId: 'reg-occ',
			targetUnidadId: UNIT_TI_OCC_ID
		})
		expect(rule.toPrimitives().categoryId).toBe(CAT_1_ID)
	})

	it('filters portal catalog templates by ALL_USERS, INTERNAL_ONLY and RESTRICTED_UNITS', async () => {
		const repo = {
			findCatalogTree: jest.fn().mockResolvedValue(makeSampleTree())
		} as unknown as TicketCatalogRepository
		const finder = new TicketPortalCatalogFinder({ ticketCatalogRepository: repo })

		const portalRegular = await finder.run({
			userType: UserTypeEnum.PORTAL,
			unidadId: UNIT_DEFAULT_ID
		})
		expect(portalRegular[0].categories[0].templates.map(t => t.id)).toEqual([TPL_PUBLIC_ID])

		const portalSecurity = await finder.run({
			userType: UserTypeEnum.PORTAL,
			unidadId: UNIT_SECURITY_ID
		})
		expect(portalSecurity[0].categories[0].templates.map(t => t.id)).toEqual([TPL_PUBLIC_ID, TPL_SECURITY_ID])

		const staffHelpdesk = await finder.run({
			userType: UserTypeEnum.STAFF,
			unidadId: 'unidad-hd'
		})
		expect(staffHelpdesk[0].categories[0].templates.map(t => t.id)).toEqual([TPL_PUBLIC_ID, TPL_INTERNAL_ID])

		const adminView = await finder.run({
			userType: UserTypeEnum.SYSTEM,
			isAdmin: true
		})
		expect(adminView[0].categories[0].templates.map(t => t.id)).toEqual([
			TPL_PUBLIC_ID,
			TPL_INTERNAL_ID,
			TPL_SECURITY_ID
		])
	})

	it('validates SLA window and approval rules on TicketTemplate.create', () => {
		expect(() =>
			TicketTemplate.create({
				categoryId: CAT_1_ID,
				name: 'SLA invalido',
				type: TicketTypeEnum.INCIDENT,
				defaultPriority: TicketPriorityEnum.HIGH,
				firstResponseMinutes: 500,
				resolutionMinutes: 100,
				routingMode: TicketRoutingModeEnum.FIXED_UNIT
			})
		).toThrow(InvalidArgumentError)

		expect(() =>
			TicketTemplate.create({
				categoryId: CAT_1_ID,
				name: 'Sin aprobador',
				type: TicketTypeEnum.REQUEST,
				defaultPriority: TicketPriorityEnum.LOW,
				firstResponseMinutes: 60,
				resolutionMinutes: 480,
				routingMode: TicketRoutingModeEnum.FIXED_UNIT,
				requiresApproval: true,
				approverStrategy: TicketApproverStrategyEnum.SPECIFIC_UNIT
			})
		).toThrow(InvalidArgumentError)

		const valid = TicketTemplate.create({
			categoryId: CAT_1_ID,
			name: 'Mobiliario',
			type: TicketTypeEnum.REQUEST,
			defaultPriority: TicketPriorityEnum.LOW,
			firstResponseMinutes: 60,
			resolutionMinutes: 480,
			routingMode: TicketRoutingModeEnum.FIXED_UNIT,
			requiresApproval: true,
			approverStrategy: TicketApproverStrategyEnum.REQUESTER_MANAGER
		})
		expect(valid.toPrimitives().requiresApproval).toBe(true)
		expect(valid.toPrimitives().allowSelfClaim).toBe(true)
		expect(valid.pullDomainEvents()).toHaveLength(1)

		const coordinatorOnly = TicketTemplate.create({
			categoryId: CAT_1_ID,
			name: 'Incidente Crítico',
			type: TicketTypeEnum.INCIDENT,
			defaultPriority: TicketPriorityEnum.CRITICAL,
			firstResponseMinutes: 30,
			resolutionMinutes: 240,
			routingMode: TicketRoutingModeEnum.BY_REGION,
			allowSelfClaim: false
		})
		expect(coordinatorOnly.toPrimitives().allowSelfClaim).toBe(false)
	})

	it('previews regional routing using catalog repository geo context', async () => {
		const repo = {
			findTemplateById: jest.fn().mockResolvedValue(makeSampleTree()[0].categories[0].templates[0]),
			findCategoryById: jest.fn().mockResolvedValue(makeSampleTree()[0].categories[0]),
			listRoutingRules: jest.fn().mockResolvedValue([
				{
					id: '55555555-5555-4555-8555-111111111111',
					areaId: AREA_TI_ID,
					categoryId: null,
					templateId: null,
					regionId: 'reg-occ',
					administrativeRegionId: null,
					targetUnidadId: UNIT_TI_OCC_ID,
					priority: 10,
					isActive: true
				}
			]),
			findLocationGeoContext: jest.fn().mockResolvedValue({
				locationId: 'loc-maracaibo',
				regionId: 'reg-occ',
				administrativeRegionId: 'adm-occ'
			})
		} as unknown as TicketCatalogRepository

		const manager = new TicketRoutingRuleManager({ ticketCatalogRepository: repo })
		const result = await manager.preview({ templateId: TPL_PUBLIC_ID, locationId: 'loc-maracaibo' })
		expect(result.targetUnidadId).toBe(UNIT_TI_OCC_ID)
		expect(result.matchedBy).toBe('AREA_AND_REGION')
		expect(result.locationGeo?.regionId).toBe('reg-occ')
	})
})
