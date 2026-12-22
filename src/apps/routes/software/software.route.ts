import { type Router } from 'express'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { hasPermission } from '../../Middleware/authorization'
import { criteriaConverterMiddleware } from '../../Middleware/criteriaConverterMiddleware'
import { idParamSchema } from '../../Middleware/commonValidators'
import { validateReqSchema } from '../../Middleware/validatorSchema'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'
import { type SoftwareGetAllController } from '../../controllers/software/software.get-all.controller'
import { type SoftwareGetController } from '../../controllers/software/software.get.controller'
import { type SoftwarePostController } from '../../controllers/software/software.post.controller'
import { type SoftwarePatchController } from '../../controllers/software/software.patch.controller'
import { type SoftwareDeleteController } from '../../controllers/software/software.delete.controller'
import { type SoftwareDashboardGetController } from '../../controllers/software/software-dashboard.controller'
import { type SoftwareLicenseGetAllController } from '../../controllers/software/software-license.get-all.controller'
import { type SoftwareLicenseGetController } from '../../controllers/software/software-license.get.controller'
import { type SoftwareLicensePostController } from '../../controllers/software/software-license.post.controller'
import { type SoftwareLicensePatchController } from '../../controllers/software/software-license.patch.controller'
import { type SoftwareLicenseDeleteController } from '../../controllers/software/software-license.delete.controller'
import { type SoftwareAssignmentGetAllController } from '../../controllers/software/software-assignment.get-all.controller'
import { type SoftwareAssignmentGetController } from '../../controllers/software/software-assignment.get.controller'
import { type SoftwareAssignmentPostController } from '../../controllers/software/software-assignment.post.controller'
import { type SoftwareAssignmentUnassignController } from '../../controllers/software/software-assignment.unassign.controller'
import {
	patchSoftwareLicenseSchema,
	patchSoftwareSchema,
	postSoftwareAssignmentSchema,
	postSoftwareLicenseSchema,
	postSoftwareSchema,
	unassignSoftwareSchema
} from './software.validator'

export const register = async (router: Router) => {
	const getAllSoftware: SoftwareGetAllController = container.resolve(SoftwareDependencies.GetAllController)
	const getSoftware: SoftwareGetController = container.resolve(SoftwareDependencies.GetController)
	const postSoftware: SoftwarePostController = container.resolve(SoftwareDependencies.PostController)
	const patchSoftware: SoftwarePatchController = container.resolve(SoftwareDependencies.PatchController)
	const deleteSoftware: SoftwareDeleteController = container.resolve(SoftwareDependencies.DeleteController)
	const getSoftwareDashboard: SoftwareDashboardGetController = container.resolve(
		SoftwareDependencies.DashboardController
	)

	const getAllLicenses: SoftwareLicenseGetAllController = container.resolve(
		SoftwareDependencies.LicenseGetAllController
	)
	const getLicense: SoftwareLicenseGetController = container.resolve(SoftwareDependencies.LicenseGetController)
	const postLicense: SoftwareLicensePostController = container.resolve(SoftwareDependencies.LicensePostController)
	const patchLicense: SoftwareLicensePatchController = container.resolve(SoftwareDependencies.LicensePatchController)
	const deleteLicense: SoftwareLicenseDeleteController = container.resolve(
		SoftwareDependencies.LicenseDeleteController
	)

	const getAllAssignments: SoftwareAssignmentGetAllController = container.resolve(
		SoftwareDependencies.AssignmentGetAllController
	)
	const getAssignment: SoftwareAssignmentGetController = container.resolve(
		SoftwareDependencies.AssignmentGetController
	)
	const postAssignment: SoftwareAssignmentPostController = container.resolve(
		SoftwareDependencies.AssignmentPostController
	)
	const unassignController: SoftwareAssignmentUnassignController = container.resolve(
		SoftwareDependencies.AssignmentUnassignController
	)

	// --- Software Licenses (antes de /software/:id para evitar colisión de ruta) ---
	/**
	 * @swagger
	 * /software-licenses:
	 *   get:
	 *     tags:
	 *       - Licencias de Software
	 *     summary: Listar licencias de software
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista paginada de licencias.
	 */
	router.get(
		'/software-licenses/',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE_LICENSES.READ_LIST),
		criteriaConverterMiddleware,
		getAllLicenses.run.bind(getAllLicenses)
	)

	router.get(
		'/software-licenses/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE_LICENSES.READ),
		idParamSchema,
		validateReqSchema,
		getLicense.run.bind(getLicense)
	)

	/**
	 * @swagger
	 * /software-licenses:
	 *   post:
	 *     tags:
	 *       - Licencias de Software
	 *     summary: Registrar una licencia de software
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '201':
	 *         description: Licencia creada exitosamente.
	 */
	router.post(
		'/software-licenses/',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE_LICENSES.CREATE),
		postSoftwareLicenseSchema,
		validateReqSchema,
		postLicense.run.bind(postLicense)
	)

	router.patch(
		'/software-licenses/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE_LICENSES.UPDATE),
		patchSoftwareLicenseSchema,
		validateReqSchema,
		patchLicense.run.bind(patchLicense)
	)

	router.delete(
		'/software-licenses/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE_LICENSES.DELETE),
		idParamSchema,
		validateReqSchema,
		deleteLicense.run.bind(deleteLicense)
	)

	// --- Software Assignments ---
	/**
	 * @swagger
	 * /software-assignments:
	 *   get:
	 *     tags:
	 *       - Asignaciones de Software
	 *     summary: Listar asignaciones de software a equipos y empleados
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista paginada de asignaciones.
	 */
	router.get(
		'/software-assignments/',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE_ASSIGNMENTS.READ_LIST),
		criteriaConverterMiddleware,
		getAllAssignments.run.bind(getAllAssignments)
	)

	router.get(
		'/software-assignments/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE_ASSIGNMENTS.READ),
		idParamSchema,
		validateReqSchema,
		getAssignment.run.bind(getAssignment)
	)

	/**
	 * @swagger
	 * /software-assignments:
	 *   post:
	 *     tags:
	 *       - Asignaciones de Software
	 *     summary: Asignar software a un equipo o empleado validando cupos de licencia
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '201':
	 *         description: Software asignado exitosamente.
	 */
	router.post(
		'/software-assignments/',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE_ASSIGNMENTS.ASSIGN),
		postSoftwareAssignmentSchema,
		validateReqSchema,
		postAssignment.run.bind(postAssignment)
	)

	router.patch(
		'/software-assignments/:id/unassign',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE_ASSIGNMENTS.UNASSIGN),
		unassignSoftwareSchema,
		validateReqSchema,
		unassignController.run.bind(unassignController)
	)

	// --- Software Catalog ---
	/**
	 * @swagger
	 * /software/dashboard:
	 *   get:
	 *     tags:
	 *       - Software
	 *     summary: Obtener métricas del dashboard de software y licencias
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Métricas agregadas de software, licencias y asignaciones.
	 */
	router.get(
		'/software/dashboard',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE.READ_LIST),
		getSoftwareDashboard.run.bind(getSoftwareDashboard)
	)

	/**
	 * @swagger
	 * /software:
	 *   get:
	 *     tags:
	 *       - Software
	 *     summary: Listar catálogo de software
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista paginada de software.
	 */
	router.get(
		'/software/',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE.READ_LIST),
		criteriaConverterMiddleware,
		getAllSoftware.run.bind(getAllSoftware)
	)

	router.get(
		'/software/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE.READ),
		idParamSchema,
		validateReqSchema,
		getSoftware.run.bind(getSoftware)
	)

	/**
	 * @swagger
	 * /software:
	 *   post:
	 *     tags:
	 *       - Software
	 *     summary: Registrar un nuevo software en el catálogo
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '201':
	 *         description: Software creado exitosamente.
	 */
	router.post(
		'/software/',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE.CREATE),
		postSoftwareSchema,
		validateReqSchema,
		postSoftware.run.bind(postSoftware)
	)

	router.patch(
		'/software/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE.UPDATE),
		patchSoftwareSchema,
		validateReqSchema,
		patchSoftware.run.bind(patchSoftware)
	)

	router.delete(
		'/software/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.SOFTWARE.DELETE),
		idParamSchema,
		validateReqSchema,
		deleteSoftware.run.bind(deleteSoftware)
	)
}
