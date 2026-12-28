import type { Router } from 'express'
import { container } from '../../di/container'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { LocationDependencies } from '../../di/location/location.di'
import { LocationMonitoringDependencies } from '../../di/location/location-monitoring.di'
import type { LocationGetController } from '../../controllers/location/location.get.controller'
import type { LocationGetAllController } from '../../controllers/location/location.get-all.controller'
import type { LocationSearchByCriteriaController } from '../../controllers/location/location.search-by-criteria.controller'
import type { LocationPostController } from '../../controllers/location/location.post.controller'
import type { LocationPatchController } from '../../controllers/location/location.patch.controller'
import type { LocationPingStatusController } from '../../controllers/location/location-pingstatus.controller'
import type { LocationMonitoringDashboardGetController } from '../../controllers/location/location-monitoring-dashboard.controller'
import type { LocationMonitoringDashboardByStateGetController } from '../../controllers/location/location-monitoring-dashboard-by-state.controller'
import type { LocationMonitoringDashboardByLocationGetController } from '../../controllers/location/location-monitoring-dashboard-by-location.controller'
import { criteriaConverterMiddleware } from '../../Middleware/criteriaConverterMiddleware'
import { hasPermission } from '../../Middleware/authorization'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'
import { dateRangeQuerySchema, idParamSchema, uptimeQuerySchema } from '../../Middleware/commonValidators'
import { validateReqSchema } from '../../Middleware/validatorSchema'
import { patchLocationSchema, postLocationSchema } from './location.validator'
import type { LocationMonitoringUptimeGetController } from '../../controllers/location/location-monitoring-uptime.controller'
import type { LocationMonitoringUptimeDashboardGetController } from '../../controllers/location/location-monitoring-uptime-dashboard.controller'

export const register = async (router: Router) => {
	const getController: LocationGetController = container.resolve(LocationDependencies.GetController)
	const getAllController: LocationGetAllController = container.resolve(LocationDependencies.GetAllController)
	const searchByCriteria: LocationSearchByCriteriaController = container.resolve(
		LocationDependencies.GetByCriteriaController
	)
	const postController: LocationPostController = container.resolve(LocationDependencies.PostController)
	const patchController: LocationPatchController = container.resolve(LocationDependencies.PatchController)

	const locationPingStatusController: LocationPingStatusController = container.resolve(
		LocationMonitoringDependencies.LocationPingStatusController
	)

	const locationMonitoringDashboardGetController: LocationMonitoringDashboardGetController = container.resolve(
		LocationMonitoringDependencies.LocationMonitoringDashboardGetController
	)
	const locationMonitoringDashboardByStateGetController: LocationMonitoringDashboardByStateGetController =
		container.resolve(LocationMonitoringDependencies.LocationMonitoringDashboardByStateGetController)
	const locationMonitoringDashboardByLocationGetController: LocationMonitoringDashboardByLocationGetController =
		container.resolve(LocationMonitoringDependencies.LocationMonitoringDashboardByLocationGetController)

	const locationMonitoringUptimeGetController: LocationMonitoringUptimeGetController = container.resolve(
		LocationMonitoringDependencies.LocationMonitoringUptimeGetController
	)
	const locationMonitoringUptimeDashboardGetController: LocationMonitoringUptimeDashboardGetController =
		container.resolve(LocationMonitoringDependencies.LocationMonitoringUptimeDashboardGetController)
	/**
	 * @swagger
	 * /locations:
	 *   get:
	 *     tags:
	 *       - Ubicaciones
	 *     summary: Buscar ubicaciones por criterios
	 *     description: Devuelve una lista paginada de ubicaciones que coinciden con los filtros de búsqueda.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: query
	 *         name: filters
	 *         schema:
	 *           type: string
	 *         description: Filtros de búsqueda (ej. `field,operator,value`).
	 *       - in: query
	 *         name: orderBy
	 *         schema:
	 *           type: string
	 *           enum: [name, typeOfSiteId, locationStatusId, subnet, updatedAt, createdAt, siteId, cityId, stateId, regionId, administrativeRegionId]
	 *         description: Campo por el cual ordenar.
	 *       - in: query
	 *         name: orderType
	 *         schema:
	 *           type: string
	 *           enum: [ASC, DESC, asc, desc]
	 *         description: Tipo de orden (ASC/DESC o asc/desc).
	 *       - in: query
	 *         name: limit
	 *         schema:
	 *           type: integer
	 *         description: Número de resultados por página.
	 *       - in: query
	 *         name: offset
	 *         schema:
	 *           type: integer
	 *         description: Número de resultados a saltar.
	 *     responses:
	 *       '200':
	 *         description: Búsqueda exitosa.
	 */
	router.get(
		'/locations/',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.READ_LIST),
		criteriaConverterMiddleware,
		searchByCriteria.run.bind(searchByCriteria)
	)

	/**
	 * @swagger
	 * /locations/all:
	 *   get:
	 *     tags:
	 *       - Ubicaciones
	 *     summary: Obtener todas las ubicaciones
	 *     description: Devuelve una lista completa de todas las ubicaciones sin paginación.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista de ubicaciones obtenida con éxito.
	 */
	router.get(
		'/locations/all',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.READ_LIST),
		criteriaConverterMiddleware,
		getAllController.run.bind(getAllController)
	)

	/**
	 * @swagger
	 * /locations/ping-status:
	 *   get:
	 *     tags:
	 *       - Ubicaciones
	 *     summary: Obtener estado de ping de ubicaciones
	 *     description: Devuelve el estado de conexión (ping) de las ubicaciones monitorizadas.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Estado de ping obtenido.
	 */
	router.get(
		'/locations/ping-status',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.READ_PING_STATUS),
		criteriaConverterMiddleware,
		locationPingStatusController.run.bind(locationPingStatusController)
	)

	/**
	 * @swagger
	 * /locations/dashboard/monitoring:
	 *   get:
	 *     tags:
	 *       - Ubicaciones
	 *     summary: Obtener datos del dashboard de monitoreo de ubicaciones
	 *     description: Devuelve un resumen de datos para el dashboard de monitoreo de ubicaciones.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Datos del dashboard obtenidos con éxito.
	 */
	router.get(
		'/locations/dashboard/monitoring',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.READ_MONITORING_DASHBOARD),
		criteriaConverterMiddleware,
		locationMonitoringDashboardGetController.run.bind(locationMonitoringDashboardGetController)
	)

	/**
	 * @swagger
	 * /locations/dashboard/monitoringbystate:
	 *   get:
	 *     tags:
	 *       - Ubicaciones
	 *     summary: Obtener datos del dashboard de monitoreo de ubicaciones por estado
	 *     description: Devuelve un resumen de datos de monitoreo de ubicaciones agrupados por estado.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Datos del dashboard obtenidos con éxito.
	 */
	router.get(
		'/locations/dashboard/monitoringbystate',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.READ_MONITORING_BY_STATE_DASHBOARD),
		criteriaConverterMiddleware,
		locationMonitoringDashboardByStateGetController.run.bind(locationMonitoringDashboardByStateGetController)
	)

	/**
	 * @swagger
	 * /locations/dashboard/monitoringbylocation:
	 *   get:
	 *     tags:
	 *       - Ubicaciones
	 *     summary: Obtener datos del dashboard de monitoreo de ubicaciones por ubicación
	 *     description: Devuelve un resumen de datos de monitoreo de ubicaciones agrupados por ubicación.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Datos del dashboard obtenidos con éxito.
	 */
	router.get(
		'/locations/dashboard/monitoringbylocation',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.READ_MONITORING_BY_LOCATION_DASHBOARD),
		criteriaConverterMiddleware,
		locationMonitoringDashboardByLocationGetController.run.bind(locationMonitoringDashboardByLocationGetController)
	)

	/**
	 * @swagger
	 * /locations/uptime/dashboard:
	 *   get:
	 *     tags:
	 *       - Ubicaciones
	 *       - Monitoreo
	 *     summary: Obtener métricas globales de uptime de ubicaciones
	 *     description: Devuelve estadísticas consolidadas de disponibilidad de ubicaciones en un rango de fechas.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: query
	 *         name: from
	 *         required: false
	 *         schema:
	 *           type: string
	 *           format: date-time
	 *       - in: query
	 *         name: to
	 *         required: false
	 *         schema:
	 *           type: string
	 *           format: date-time
	 *     responses:
	 *       '200':
	 *         description: Métricas globales de uptime obtenidas con éxito.
	 *       '422':
	 *         description: Parámetros de fecha inválidos.
	 *       '401':
	 *         description: No autorizado.
	 *       '403':
	 *         description: Sin permisos suficientes.
	 */
	router.get(
		'/locations/uptime/dashboard',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.READ_MONITORING_DASHBOARD),
		dateRangeQuerySchema,
		validateReqSchema,
		locationMonitoringUptimeDashboardGetController.run.bind(locationMonitoringUptimeDashboardGetController)
	)

	/**
	 * @swagger
	 * /locations/{id}/uptime:
	 *   get:
	 *     tags:
	 *       - Ubicaciones
	 *       - Monitoreo
	 *     summary: Obtener historial de uptime de una ubicación
	 *     description: Devuelve el porcentaje de disponibilidad, tiempo en línea/caído y el listado de caídas de una ubicación en un rango de fechas (por defecto últimos 30 días).
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *           format: uuid
	 *         description: ID de la ubicación.
	 *       - in: query
	 *         name: from
	 *         required: false
	 *         schema:
	 *           type: string
	 *           format: date-time
	 *         description: Fecha de inicio en formato ISO 8601 (ej. 2026-12-01T00:00:00Z).
	 *       - in: query
	 *         name: to
	 *         required: false
	 *         schema:
	 *           type: string
	 *           format: date-time
	 *         description: Fecha de fin en formato ISO 8601 (ej. 2026-12-06T23:59:59Z).
	 *     responses:
	 *       '200':
	 *         description: Resumen de uptime obtenido con éxito.
	 *         content:
	 *           application/json:
	 *             schema:
	 *               $ref: '#/components/schemas/UptimeSummary'
	 *       '400':
	 *         description: Parámetros inválidos.
	 *       '401':
	 *         description: No autorizado.
	 *       '403':
	 *         description: Sin permisos suficientes.
	 */
	router.get(
		'/locations/:id/uptime',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.READ_PING_STATUS),
		uptimeQuerySchema,
		validateReqSchema,
		locationMonitoringUptimeGetController.run.bind(locationMonitoringUptimeGetController)
	)

	/**
	 * @swagger
	 * /locations/{id}:
	 *   get:
	 *     tags:
	 *       - Ubicaciones
	 *     summary: Obtener una ubicación por ID
	 *     description: Devuelve los detalles completos de una ubicación específica.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *         description: ID de la ubicación.
	 *     responses:
	 *       '200':
	 *         description: Detalles de la ubicación.
	 *       '404':
	 *         description: Ubicación no encontrada.
	 */
	router.get(
		'/locations/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.READ),
		idParamSchema,
		validateReqSchema,
		getController.run.bind(getController)
	)

	/**
	 * @swagger
	 * /locations:
	 *   post:
	 *     tags:
	 *       - Ubicaciones
	 *     summary: Crear una nueva ubicación
	 *     description: Añade una nueva ubicación al sistema.
	 *     security:
	 *       - bearerAuth: []
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         application/json:
	 *           schema:
	 *             $ref: '#/components/schemas/Location'
	 *     responses:
	 *       '201':
	 *         description: Ubicación creada con éxito.
	 *       '400':
	 *         description: Datos de entrada no válidos.
	 */
	router.post(
		'/locations/',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.CREATE),
		postLocationSchema,
		validateReqSchema,
		postController.run.bind(postController)
	)

	/**
	 * @swagger
	 * /locations/{id}:
	 *   patch:
	 *     tags:
	 *       - Ubicaciones
	 *     summary: Actualizar una ubicación existente
	 *     description: Actualiza la información de una ubicación específica.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *         description: ID de la ubicación a actualizar.
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         application/json:
	 *           schema:
	 *             $ref: '#/components/schemas/Location'
	 *     responses:
	 *       '200':
	 *         description: Ubicación actualizada con éxito.
	 *       '404':
	 *         description: Ubicación no encontrada.
	 *       '409':
	 *         description: Conflicto de concurrencia optimista (la versión enviada no coincide).
	 *       '422':
	 *         description: Error de validación en los datos enviados.
	 */
	router.patch(
		'/locations/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.LOCATIONS.UPDATE),
		patchLocationSchema,
		validateReqSchema,
		patchController.run.bind(patchController)
	)
}
