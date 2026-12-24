import type { Router } from 'express'
import { container } from '../../di/container'
import { DeviceDependencies } from '../../di/device/device.di'
import { ComputerDashboardDependencies } from '../../di/device/computerDashboard.di'
import { criteriaConverterMiddleware } from '../../Middleware/criteriaConverterMiddleware'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { hasPermission } from '../../Middleware/authorization'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'
import { dateRangeQuerySchema, idParamSchema, uptimeQuerySchema } from '../../Middleware/commonValidators'
import { validateReqSchema } from '../../Middleware/validatorSchema'
import { patchDeviceSchema, postDeviceSchema } from './device.validator'

// import { type DeviceGetAllController } from '../controllers/device/device.getAll.controller'
import type { DevicePatchController } from '../../controllers/device/device.patch.controller'
import type { DeviceGetController } from '../../controllers/device/device.get.controller'
import type { DevicePostController } from '../../controllers/device/device.post.controller'
import type { DeviceSearchByCriteriaController } from '../../controllers/device/device.search-by-criteria.controller'
import type { DeviceDeleteController } from '../../controllers/device/device.delete.controller'
import type { DeviceDownloadExcelServiceController } from '../../controllers/device/device.download-excel-service.controller'
import type { ComputerDashboardGetController } from '../../controllers/device/device-computer-dashboard.controller'
import type { DevicePingStatusController } from '../../controllers/device/device-pingstatus.controller'
import type { DeviceMonitoringDashboardGetController } from '../../controllers/device/device-monitoring-dashboard.controller'
import type { DeviceMonitoringDashboardByStateGetController } from '../../controllers/device/device-monitoring-dashboard-by-state.controller'
import type { DeviceMonitoringDashboardByLocationGetController } from '../../controllers/device/device-monitoring-dashboard-by-location.controller'
import type { ComputerCountBrandDashboardGetController } from '../../controllers/device/device-compoter-count-brand-dashboard.controller'
import type { DeviceMonitoringUptimeGetController } from '../../controllers/device/device-monitoring-uptime.controller'
import type { DeviceMonitoringUptimeDashboardGetController } from '../../controllers/device/device-monitoring-uptime-dashboard.controller'

export const register = async (router: Router) => {
	const getController: DeviceGetController = container.resolve(DeviceDependencies.GetController)
	const postController: DevicePostController = container.resolve(DeviceDependencies.PostController)
	const patchController: DevicePatchController = container.resolve(DeviceDependencies.PatchController)
	const searchByCriteria: DeviceSearchByCriteriaController = container.resolve(
		DeviceDependencies.GetByCriteriaController
	)
	const deleteController: DeviceDeleteController = container.resolve(DeviceDependencies.DeleteController)
	const download: DeviceDownloadExcelServiceController = container.resolve(DeviceDependencies.ExcelDownloadController)
	const computerDashboard: ComputerDashboardGetController = container.resolve(
		ComputerDashboardDependencies.ComputerDashboardGetController
	)
	const computerCountBrandDashboard: ComputerCountBrandDashboardGetController = container.resolve(
		ComputerDashboardDependencies.ComputerCountBrandDashboardGetController
	)

	const devicePingStatusController: DevicePingStatusController = container.resolve(
		DeviceDependencies.PingStatusController
	)

	const deviceMonitoringDashboardGetController: DeviceMonitoringDashboardGetController = container.resolve(
		ComputerDashboardDependencies.DeviceMonitoringDashboardGetController
	)
	const deviceMonitoringDashboardByStateGetController: DeviceMonitoringDashboardByStateGetController =
		container.resolve(ComputerDashboardDependencies.DeviceMonitoringDashboardByStateGetController)
	const deviceMonitoringDashboardByLocationGetController: DeviceMonitoringDashboardByLocationGetController =
		container.resolve(ComputerDashboardDependencies.DeviceMonitoringDashboardByLocationGetController)

	const deviceMonitoringUptimeGetController: DeviceMonitoringUptimeGetController = container.resolve(
		DeviceDependencies.MonitoringUptimeGetController
	)
	const deviceMonitoringUptimeDashboardGetController: DeviceMonitoringUptimeDashboardGetController =
		container.resolve(DeviceDependencies.MonitoringUptimeDashboardGetController)

	/**
	 * @swagger
	 * /devices:
	 *   get:
	 *     tags:
	 *       - Dispositivos
	 *     summary: Buscar dispositivos por criterios
	 *     description: Devuelve una lista paginada de dispositivos que coinciden con los filtros de búsqueda.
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
	 *         description: Campo por el cual ordenar.
	 *       - in: query
	 *         name: orderType
	 *         schema:
	 *           type: string
	 *         description: Tipo de orden (asc, desc).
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
		'/devices/',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.READ_LIST),
		criteriaConverterMiddleware,
		searchByCriteria.run.bind(searchByCriteria)
	)

	/**
	 * @swagger
	 * /devices/ping-status:
	 *   get:
	 *     tags:
	 *       - Dispositivos
	 *     summary: Obtener estado de ping de dispositivos
	 *     description: Devuelve el estado de conexión (ping) de los dispositivos monitorizados.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Estado de ping obtenido.
	 */
	router.get(
		'/devices/ping-status',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.READ_PING_STATUS),
		criteriaConverterMiddleware,
		devicePingStatusController.run.bind(devicePingStatusController)
	)

	/**
	 * @swagger
	 * /devices/download:
	 *   get:
	 *     tags:
	 *       - Dispositivos
	 *     summary: Descargar inventario en Excel
	 *     description: Genera y descarga un archivo Excel con la lista de dispositivos.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Archivo Excel generado.
	 *         content:
	 *           application/vnd.openxmlformats-officedocument.spreadsheetml.sheet:
	 *             schema:
	 *               type: string
	 *               format: binary
	 */
	router.get(
		'/devices/download',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.DOWNLOAD),
		criteriaConverterMiddleware,
		download.run.bind(download)
	)

	/**
	 * @swagger
	 * /devices/dashboard/computer:
	 *   get:
	 *     tags:
	 *       - Dashboard
	 *       - Dispositivos
	 *     summary: Obtener datos de dashboard para computadoras
	 *     description: Devuelve un resumen de datos específico para los dispositivos de tipo computadora.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Datos del dashboard de computadoras obtenidos con éxito.
	 */
	router.get(
		'/devices/dashboard/computer',
		...protectedRoute,
		hasPermission(PERMISSIONS.DASHBOARD.READ_COMPUTER_DASHBOARD),
		computerDashboard.run.bind(computerDashboard)
	)

	/**
	 * @swagger
	 * /devices/dashboard/computer-count-brand:
	 *   get:
	 *     tags:
	 *       - Dashboard
	 *       - Dispositivos
	 *     summary: Obtener conteo de computadoras por marca
	 *     description: Devuelve un resumen del conteo de computadoras agrupado por marca, modelo y tipo de sitio.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Datos del conteo de computadoras por marca obtenidos con éxito.
	 */
	router.get(
		'/devices/dashboard/computer-count-brand',
		...protectedRoute,
		hasPermission(PERMISSIONS.DASHBOARD.READ_COMPUTER_DASHBOARD),
		criteriaConverterMiddleware,
		computerCountBrandDashboard.run.bind(computerCountBrandDashboard)
	)

	/**
	 * @swagger
	 * /devices/dashboard/monitoring:
	 *   get:
	 *     tags:
	 *       - Dashboard
	 *       - Dispositivos
	 *     summary: Obtener datos de monitoreo de dispositivos
	 *     description: Devuelve datos generales del dashboard de monitoreo de dispositivos.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Datos del dashboard de monitoreo obtenidos con éxito.
	 */
	router.get(
		'/devices/dashboard/monitoring',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.READ_MONITORING_DASHBOARD),
		criteriaConverterMiddleware,
		deviceMonitoringDashboardGetController.run.bind(deviceMonitoringDashboardGetController)
	)

	/**
	 * @swagger
	 * /devices/dashboard/monitoringbystate:
	 *   get:
	 *     tags:
	 *       - Dashboard
	 *       - Dispositivos
	 *     summary: Obtener datos de monitoreo por estado
	 *     description: Devuelve datos del dashboard de monitoreo de dispositivos, agrupados por estado.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Datos del dashboard de monitoreo por estado obtenidos con éxito.
	 */
	router.get(
		'/devices/dashboard/monitoringbystate',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.READ_MONITORING_BY_STATE_DASHBOARD),
		criteriaConverterMiddleware,
		deviceMonitoringDashboardByStateGetController.run.bind(deviceMonitoringDashboardByStateGetController)
	)

	/**
	 * @swagger
	 * /devices/dashboard/monitoringbylocation:
	 *   get:
	 *     tags:
	 *       - Dashboard
	 *       - Dispositivos
	 *     summary: Obtener datos de monitoreo por ubicación
	 *     description: Devuelve datos del dashboard de monitoreo de dispositivos, agrupados por ubicación.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Datos del dashboard de monitoreo por ubicación obtenidos con éxito.
	 */
	router.get(
		'/devices/dashboard/monitoringbylocation',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.READ_MONITORING_BY_LOCATION_DASHBOARD),
		criteriaConverterMiddleware,
		deviceMonitoringDashboardByLocationGetController.run.bind(deviceMonitoringDashboardByLocationGetController)
	)

	/**
	 * @swagger
	 * /devices/uptime/dashboard:
	 *   get:
	 *     tags:
	 *       - Dispositivos
	 *       - Monitoreo
	 *     summary: Obtener métricas globales de uptime de dispositivos
	 *     description: Devuelve estadísticas consolidadas de disponibilidad de dispositivos en un rango de fechas.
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
		'/devices/uptime/dashboard',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.READ_MONITORING_DASHBOARD),
		dateRangeQuerySchema,
		validateReqSchema,
		deviceMonitoringUptimeDashboardGetController.run.bind(deviceMonitoringUptimeDashboardGetController)
	)

	/**
	 * @swagger
	 * /devices/{id}/uptime:
	 *   get:
	 *     tags:
	 *       - Dispositivos
	 *       - Monitoreo
	 *     summary: Obtener historial de uptime de un dispositivo
	 *     description: Devuelve el porcentaje de disponibilidad, tiempo en línea/caído y el listado de caídas de un dispositivo en un rango de fechas (por defecto últimos 30 días).
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *           format: uuid
	 *         description: ID del dispositivo.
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
		'/devices/:id/uptime',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.READ_PING_STATUS),
		uptimeQuerySchema,
		validateReqSchema,
		deviceMonitoringUptimeGetController.run.bind(deviceMonitoringUptimeGetController)
	)

	/**
	 * @swagger
	 * /devices/{id}:
	 *   get:
	 *     tags:
	 *       - Dispositivos
	 *     summary: Obtener un dispositivo por ID
	 *     description: Devuelve los detalles completos de un dispositivo específico.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *         description: ID del dispositivo.
	 *     responses:
	 *       '200':
	 *         description: Detalles del dispositivo.
	 *       '404':
	 *         description: Dispositivo no encontrado.
	 */
	router.get(
		'/devices/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.READ),
		idParamSchema,
		validateReqSchema,
		getController.run.bind(getController)
	)

	/**
	 * @swagger
	 * /devices:
	 *   post:
	 *     tags:
	 *       - Dispositivos
	 *     summary: Crear un nuevo dispositivo
	 *     description: Añade un nuevo dispositivo al inventario.
	 *     security:
	 *       - bearerAuth: []
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         application/json:
	 *           schema:
	 *             $ref: '#/components/schemas/Device'
	 *     responses:
	 *       '201':
	 *         description: Dispositivo creado con éxito.
	 *       '400':
	 *         description: Datos de entrada no válidos.
	 */
	router.post(
		'/devices/',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.CREATE),
		postDeviceSchema,
		validateReqSchema,
		postController.run.bind(postController)
	)

	/**
	 * @swagger
	 * /devices/{id}:
	 *   patch:
	 *     tags:
	 *       - Dispositivos
	 *     summary: Actualizar un dispositivo existente
	 *     description: Actualiza la información de un dispositivo específico.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *         description: ID del dispositivo a actualizar.
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         application/json:
	 *           schema:
	 *             $ref: '#/components/schemas/Device'
	 *     responses:
	 *       '200':
	 *         description: Dispositivo actualizado con éxito.
	 *       '403':
	 *         description: Sin permisos suficientes o intento de editar campos inmutables.
	 *       '404':
	 *         description: Dispositivo no encontrado.
	 *       '409':
	 *         description: Conflicto de concurrencia optimista (la versión enviada no coincide).
	 *       '422':
	 *         description: Error de validación en los datos enviados.
	 */
	router.patch(
		'/devices/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.UPDATE),
		patchDeviceSchema,
		validateReqSchema,
		patchController.run.bind(patchController)
	)

	/**
	 * @swagger
	 * /devices/{id}:
	 *   delete:
	 *     tags:
	 *       - Dispositivos
	 *     summary: Eliminar un dispositivo
	 *     description: Elimina un dispositivo del inventario por su ID.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *         description: ID del dispositivo a eliminar.
	 *     responses:
	 *       '204':
	 *         description: Dispositivo eliminado con éxito.
	 *       '404':
	 *         description: Dispositivo no encontrado.
	 */
	router.delete(
		'/devices/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.DEVICES.DELETE),
		idParamSchema,
		validateReqSchema,
		deleteController.run.bind(deleteController)
	)
}
