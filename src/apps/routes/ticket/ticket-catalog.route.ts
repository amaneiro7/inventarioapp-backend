import { type Router } from 'express'
import { container } from '../../di/container'
import { TicketCatalogDependencies } from '../../di/ticket/ticket-catalog.di'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { hasPermission } from '../../Middleware/authorization'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'
import type { TicketCatalogPortalGetController } from '../../controllers/ticket/ticket-catalog.portal-get.controller'
import type { TicketCatalogAdminGetController } from '../../controllers/ticket/ticket-catalog.admin-get.controller'
import type {
	TicketCatalogAreaDeleteController,
	TicketCatalogAreaPatchController,
	TicketCatalogAreaPostController
} from '../../controllers/ticket/ticket-catalog.area.controller'
import type {
	TicketCatalogCategoryDeleteController,
	TicketCatalogCategoryPatchController,
	TicketCatalogCategoryPostController
} from '../../controllers/ticket/ticket-catalog.category.controller'
import type {
	TicketCatalogTemplateDeleteController,
	TicketCatalogTemplatePatchController,
	TicketCatalogTemplatePostController
} from '../../controllers/ticket/ticket-catalog.template.controller'
import type {
	TicketCatalogRoutingPreviewController,
	TicketCatalogRoutingRuleDeleteController,
	TicketCatalogRoutingRuleGetAllController,
	TicketCatalogRoutingRulePatchController,
	TicketCatalogRoutingRulePostController
} from '../../controllers/ticket/ticket-catalog.routing-rule.controller'

/**
 * @swagger
 * tags:
 *   name: TicketCatalog
 *   description: Catálogo jerárquico multi-área de servicios, plantillas y reglas de enrutamiento de tickets
 */
export const register = (router: Router) => {
	const portalGet = container.resolve<TicketCatalogPortalGetController>(TicketCatalogDependencies.PortalGetController)
	const adminGet = container.resolve<TicketCatalogAdminGetController>(TicketCatalogDependencies.AdminGetController)
	const areaPost = container.resolve<TicketCatalogAreaPostController>(TicketCatalogDependencies.AreaPostController)
	const areaPatch = container.resolve<TicketCatalogAreaPatchController>(TicketCatalogDependencies.AreaPatchController)
	const areaDelete = container.resolve<TicketCatalogAreaDeleteController>(
		TicketCatalogDependencies.AreaDeleteController
	)
	const catPost = container.resolve<TicketCatalogCategoryPostController>(
		TicketCatalogDependencies.CategoryPostController
	)
	const catPatch = container.resolve<TicketCatalogCategoryPatchController>(
		TicketCatalogDependencies.CategoryPatchController
	)
	const catDelete = container.resolve<TicketCatalogCategoryDeleteController>(
		TicketCatalogDependencies.CategoryDeleteController
	)
	const tplPost = container.resolve<TicketCatalogTemplatePostController>(
		TicketCatalogDependencies.TemplatePostController
	)
	const tplPatch = container.resolve<TicketCatalogTemplatePatchController>(
		TicketCatalogDependencies.TemplatePatchController
	)
	const tplDelete = container.resolve<TicketCatalogTemplateDeleteController>(
		TicketCatalogDependencies.TemplateDeleteController
	)
	const ruleGetAll = container.resolve<TicketCatalogRoutingRuleGetAllController>(
		TicketCatalogDependencies.RoutingRuleGetAllController
	)
	const rulePost = container.resolve<TicketCatalogRoutingRulePostController>(
		TicketCatalogDependencies.RoutingRulePostController
	)
	const rulePatch = container.resolve<TicketCatalogRoutingRulePatchController>(
		TicketCatalogDependencies.RoutingRulePatchController
	)
	const ruleDelete = container.resolve<TicketCatalogRoutingRuleDeleteController>(
		TicketCatalogDependencies.RoutingRuleDeleteController
	)
	const routingPreview = container.resolve<TicketCatalogRoutingPreviewController>(
		TicketCatalogDependencies.RoutingPreviewController
	)

	/**
	 * @swagger
	 * /ticket-catalog/portal:
	 *   get:
	 *     summary: Obtener catálogo de servicios visible para el usuario autenticado
	 *     tags: [TicketCatalog]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Árbol filtrado de áreas, categorías y plantillas activas
	 */
	router.get(
		'/ticket-catalog/portal',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.READ_PORTAL),
		portalGet.run.bind(portalGet)
	)

	/**
	 * @swagger
	 * /ticket-catalog:
	 *   get:
	 *     summary: Obtener catálogo completo y reglas de enrutamiento (administración)
	 *     tags: [TicketCatalog]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Árbol completo (activos e inactivos) y lista de reglas de enrutamiento
	 */
	router.get(
		'/ticket-catalog',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.READ_LIST),
		adminGet.run.bind(adminGet)
	)

	// --- Áreas ---
	router.post(
		'/ticket-catalog/areas',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		areaPost.run.bind(areaPost)
	)
	router.patch(
		'/ticket-catalog/areas/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		areaPatch.run.bind(areaPatch)
	)
	router.delete(
		'/ticket-catalog/areas/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		areaDelete.run.bind(areaDelete)
	)

	// --- Categorías ---
	router.post(
		'/ticket-catalog/categories',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		catPost.run.bind(catPost)
	)
	router.patch(
		'/ticket-catalog/categories/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		catPatch.run.bind(catPatch)
	)
	router.delete(
		'/ticket-catalog/categories/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		catDelete.run.bind(catDelete)
	)

	// --- Plantillas ---
	router.post(
		'/ticket-catalog/templates',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		tplPost.run.bind(tplPost)
	)
	router.patch(
		'/ticket-catalog/templates/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		tplPatch.run.bind(tplPatch)
	)
	router.delete(
		'/ticket-catalog/templates/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		tplDelete.run.bind(tplDelete)
	)

	// --- Reglas de enrutamiento y simulación ---
	router.get(
		'/ticket-catalog/routing-rules',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.READ_LIST),
		ruleGetAll.run.bind(ruleGetAll)
	)
	router.post(
		'/ticket-catalog/routing-rules',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		rulePost.run.bind(rulePost)
	)
	router.patch(
		'/ticket-catalog/routing-rules/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		rulePatch.run.bind(rulePatch)
	)
	router.delete(
		'/ticket-catalog/routing-rules/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.MANAGE),
		ruleDelete.run.bind(ruleDelete)
	)
	router.post(
		'/ticket-catalog/routing-rules/preview',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKET_CATALOG.READ_LIST),
		routingPreview.run.bind(routingPreview)
	)
}
