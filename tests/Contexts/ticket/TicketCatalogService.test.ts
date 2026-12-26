import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import {
	TicketApproverStrategyEnum,
	TicketPriorityEnum,
	TicketRoutingModeEnum,
	TicketTypeEnum,
	TicketVisibilityScopeEnum
} from '../../../src/Contexts/Ticket/domain/TicketEnums'
import { TicketTemplate } from '../../../src/Contexts/Ticket/Catalog/domain/TicketCatalogEntities'
import { TicketCatalogService } from '../../../src/Contexts/Ticket/Catalog/application/TicketCatalogService'
import type { TicketCatalogRepository } from '../../../src/Contexts/Ticket/Catalog/domain/TicketCatalogRepository'
import type { TicketCatalogAreaTree } from '../../../src/Contexts/Ticket/Catalog/domain/TicketCatalog.dto'

function makeSampleTree(): TicketCatalogAreaTree[] {
	const baseTpl = {
		categoryId: 'cat-1',
		description: null,
		type: TicketTypeEnum.REQUEST,
		defaultPriority: TicketPriorityEnum.MEDIUM,
		firstResponseMinutes: 60,
		resolutionMinutes: 480,
		routingMode: TicketRoutingModeEnum.BY_REGION,
		defaultUnidadId: 'unidad-default',
		allowFirstContactResolution: false,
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
			id: 'area-ti',
			name: 'TI',
			code: 'TI',
			description: null,
			icon: 'monitor',
			isActive: true,
			sortOrder: 1,
			version: 0,
			categories: [
				{
					id: 'cat-1',
					areaId: 'area-ti',
					name: 'General',
					description: null,
					isActive: true,
					sortOrder: 1,
					version: 0,
					templates: [
						{
							...baseTpl,
							id: 'tpl-public',
							name: 'Falla PC',
							visibilityScope: TicketVisibilityScopeEnum.ALL_USERS,
							allowedCreatorUnidadIds: []
						},
						{
							...baseTpl,
							id: 'tpl-internal',
							name: 'Solo Helpdesk',
							visibilityScope: TicketVisibilityScopeEnum.INTERNAL_ONLY,
							allowedCreatorUnidadIds: []
						},
						{
							...baseTpl,
							id: 'tpl-security',
							name: 'Nuevo Ingreso',
							visibilityScope: TicketVisibilityScopeEnum.RESTRICTED_UNITS,
							allowedCreatorUnidadIds: ['unidad-seguridad']
						}
					]
				}
			]
		}
	]
}

describe('TicketCatalogService & TicketTemplate validation', () => {
	it('filters portal catalog templates by ALL_USERS, INTERNAL_ONLY and RESTRICTED_UNITS', async () => {
		const repo = {
			findCatalogTree: jest.fn().mockResolvedValue(makeSampleTree())
		} as unknown as TicketCatalogRepository
		const service = new TicketCatalogService({ ticketCatalogRepository: repo })

		const portalRegular = await service.getPortalCatalog({
			userType: UserTypeEnum.PORTAL,
			unidadId: 'unidad-otra'
		})
		expect(portalRegular[0].categories[0].templates.map(t => t.id)).toEqual(['tpl-public'])

		const portalSecurity = await service.getPortalCatalog({
			userType: UserTypeEnum.PORTAL,
			unidadId: 'unidad-seguridad'
		})
		expect(portalSecurity[0].categories[0].templates.map(t => t.id)).toEqual(['tpl-public', 'tpl-security'])

		const staffHelpdesk = await service.getPortalCatalog({
			userType: UserTypeEnum.STAFF,
			unidadId: 'unidad-hd'
		})
		expect(staffHelpdesk[0].categories[0].templates.map(t => t.id)).toEqual(['tpl-public', 'tpl-internal'])

		const adminView = await service.getPortalCatalog({
			userType: UserTypeEnum.SYSTEM,
			isAdmin: true
		})
		expect(adminView[0].categories[0].templates.map(t => t.id)).toEqual([
			'tpl-public',
			'tpl-internal',
			'tpl-security'
		])
	})

	it('validates SLA window and approval rules on TicketTemplate.create', () => {
		expect(() =>
			TicketTemplate.create({
				categoryId: 'cat-1',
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
				categoryId: 'cat-1',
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
			categoryId: 'cat-1',
			name: 'Mobiliario',
			type: TicketTypeEnum.REQUEST,
			defaultPriority: TicketPriorityEnum.LOW,
			firstResponseMinutes: 60,
			resolutionMinutes: 480,
			routingMode: TicketRoutingModeEnum.FIXED_UNIT,
			requiresApproval: true,
			approverStrategy: TicketApproverStrategyEnum.REQUESTER_MANAGER
		})
		expect(valid.requiresApproval).toBe(true)
	})

	it('previews regional routing using catalog repository geo context', async () => {
		const repo = {
			findTemplateById: jest.fn().mockResolvedValue(makeSampleTree()[0].categories[0].templates[0]),
			findCategoryById: jest.fn().mockResolvedValue(makeSampleTree()[0].categories[0]),
			listRoutingRules: jest.fn().mockResolvedValue([
				{
					id: 'r-occ',
					areaId: 'area-ti',
					templateId: null,
					regionId: 'reg-occ',
					administrativeRegionId: null,
					targetUnidadId: 'unidad-ti-occ',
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

		const service = new TicketCatalogService({ ticketCatalogRepository: repo })
		const result = await service.previewRouting({ templateId: 'tpl-public', locationId: 'loc-maracaibo' })
		expect(result.targetUnidadId).toBe('unidad-ti-occ')
		expect(result.matchedBy).toBe('AREA_AND_REGION')
		expect(result.locationGeo?.regionId).toBe('reg-occ')
	})
})
