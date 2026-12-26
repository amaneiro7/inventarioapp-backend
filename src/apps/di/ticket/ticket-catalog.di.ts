import { asClass, type AwilixContainer } from 'awilix'
import { SequelizeTicketCatalogRepository } from '../../../Contexts/Ticket/Catalog/infrastructure/sequelize/SequelizeTicketCatalogRepository'
import { TicketPortalCatalogFinder } from '../../../Contexts/Ticket/Catalog/application/TicketPortalCatalogFinder'
import { TicketAdminCatalogFinder } from '../../../Contexts/Ticket/Catalog/application/TicketAdminCatalogFinder'
import { TicketAreaManager } from '../../../Contexts/Ticket/Catalog/application/TicketAreaManager'
import { TicketCategoryManager } from '../../../Contexts/Ticket/Catalog/application/TicketCategoryManager'
import { TicketTemplateManager } from '../../../Contexts/Ticket/Catalog/application/TicketTemplateManager'
import { TicketRoutingRuleManager } from '../../../Contexts/Ticket/Catalog/application/TicketRoutingRuleManager'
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
	PortalCatalogFinder = 'ticketPortalCatalogFinder',
	AdminCatalogFinder = 'ticketAdminCatalogFinder',
	AreaManager = 'ticketAreaManager',
	CategoryManager = 'ticketCategoryManager',
	TemplateManager = 'ticketTemplateManager',
	RoutingRuleManager = 'ticketRoutingRuleManager',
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
		[TicketCatalogDependencies.PortalCatalogFinder]: asClass(TicketPortalCatalogFinder),
		[TicketCatalogDependencies.AdminCatalogFinder]: asClass(TicketAdminCatalogFinder),
		[TicketCatalogDependencies.AreaManager]: asClass(TicketAreaManager),
		[TicketCatalogDependencies.CategoryManager]: asClass(TicketCategoryManager),
		[TicketCatalogDependencies.TemplateManager]: asClass(TicketTemplateManager),
		[TicketCatalogDependencies.RoutingRuleManager]: asClass(TicketRoutingRuleManager),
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
