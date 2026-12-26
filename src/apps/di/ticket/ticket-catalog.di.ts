import { asClass, type AwilixContainer } from 'awilix'
import { SequelizeTicketCatalogRepository } from '../../../Contexts/Ticket/Catalog/infrastructure/sequelize/SequelizeTicketCatalogRepository'
import { TicketCatalogService } from '../../../Contexts/Ticket/Catalog/application/TicketCatalogService'
import { TicketCatalogPortalGetController } from '../../controllers/ticket/ticket-catalog.portal-get.controller'
import { TicketCatalogAdminGetController } from '../../controllers/ticket/ticket-catalog.admin-get.controller'
import {
	TicketCatalogAreaDeleteController,
	TicketCatalogAreaPatchController,
	TicketCatalogAreaPostController
} from '../../controllers/ticket/ticket-catalog.area.controller'
import {
	TicketCatalogCategoryDeleteController,
	TicketCatalogCategoryPatchController,
	TicketCatalogCategoryPostController
} from '../../controllers/ticket/ticket-catalog.category.controller'
import {
	TicketCatalogTemplateDeleteController,
	TicketCatalogTemplatePatchController,
	TicketCatalogTemplatePostController
} from '../../controllers/ticket/ticket-catalog.template.controller'
import {
	TicketCatalogRoutingPreviewController,
	TicketCatalogRoutingRuleDeleteController,
	TicketCatalogRoutingRuleGetAllController,
	TicketCatalogRoutingRulePatchController,
	TicketCatalogRoutingRulePostController
} from '../../controllers/ticket/ticket-catalog.routing-rule.controller'

export enum TicketCatalogDependencies {
	Repository = 'ticketCatalogRepository',
	Service = 'ticketCatalogService',
	PortalGetController = 'ticketCatalogPortalGetController',
	AdminGetController = 'ticketCatalogAdminGetController',
	AreaPostController = 'ticketCatalogAreaPostController',
	AreaPatchController = 'ticketCatalogAreaPatchController',
	AreaDeleteController = 'ticketCatalogAreaDeleteController',
	CategoryPostController = 'ticketCatalogCategoryPostController',
	CategoryPatchController = 'ticketCatalogCategoryPatchController',
	CategoryDeleteController = 'ticketCatalogCategoryDeleteController',
	TemplatePostController = 'ticketCatalogTemplatePostController',
	TemplatePatchController = 'ticketCatalogTemplatePatchController',
	TemplateDeleteController = 'ticketCatalogTemplateDeleteController',
	RoutingRuleGetAllController = 'ticketCatalogRoutingRuleGetAllController',
	RoutingRulePostController = 'ticketCatalogRoutingRulePostController',
	RoutingRulePatchController = 'ticketCatalogRoutingRulePatchController',
	RoutingRuleDeleteController = 'ticketCatalogRoutingRuleDeleteController',
	RoutingPreviewController = 'ticketCatalogRoutingPreviewController'
}

export const register = (container: AwilixContainer) => {
	container.register({
		[TicketCatalogDependencies.Repository]: asClass(SequelizeTicketCatalogRepository).singleton(),
		[TicketCatalogDependencies.Service]: asClass(TicketCatalogService),
		[TicketCatalogDependencies.PortalGetController]: asClass(TicketCatalogPortalGetController),
		[TicketCatalogDependencies.AdminGetController]: asClass(TicketCatalogAdminGetController),
		[TicketCatalogDependencies.AreaPostController]: asClass(TicketCatalogAreaPostController),
		[TicketCatalogDependencies.AreaPatchController]: asClass(TicketCatalogAreaPatchController),
		[TicketCatalogDependencies.AreaDeleteController]: asClass(TicketCatalogAreaDeleteController),
		[TicketCatalogDependencies.CategoryPostController]: asClass(TicketCatalogCategoryPostController),
		[TicketCatalogDependencies.CategoryPatchController]: asClass(TicketCatalogCategoryPatchController),
		[TicketCatalogDependencies.CategoryDeleteController]: asClass(TicketCatalogCategoryDeleteController),
		[TicketCatalogDependencies.TemplatePostController]: asClass(TicketCatalogTemplatePostController),
		[TicketCatalogDependencies.TemplatePatchController]: asClass(TicketCatalogTemplatePatchController),
		[TicketCatalogDependencies.TemplateDeleteController]: asClass(TicketCatalogTemplateDeleteController),
		[TicketCatalogDependencies.RoutingRuleGetAllController]: asClass(TicketCatalogRoutingRuleGetAllController),
		[TicketCatalogDependencies.RoutingRulePostController]: asClass(TicketCatalogRoutingRulePostController),
		[TicketCatalogDependencies.RoutingRulePatchController]: asClass(TicketCatalogRoutingRulePatchController),
		[TicketCatalogDependencies.RoutingRuleDeleteController]: asClass(TicketCatalogRoutingRuleDeleteController),
		[TicketCatalogDependencies.RoutingPreviewController]: asClass(TicketCatalogRoutingPreviewController)
	})
}
