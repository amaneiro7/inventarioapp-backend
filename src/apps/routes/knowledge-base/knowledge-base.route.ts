import { type Router } from 'express'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { hasPermission } from '../../Middleware/authorization'
import { criteriaConverterMiddleware } from '../../Middleware/criteriaConverterMiddleware'
import { idParamSchema } from '../../Middleware/commonValidators'
import { validateReqSchema } from '../../Middleware/validatorSchema'
import { manualPdfUpload } from '../../Middleware/manualPdfUpload'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'
import { type ManualGetAllController } from '../../controllers/knowledge-base/manual.get-all.controller'
import { type ManualGetController } from '../../controllers/knowledge-base/manual.get.controller'
import { type ManualPostController } from '../../controllers/knowledge-base/manual.post.controller'
import { type ManualPatchController } from '../../controllers/knowledge-base/manual.patch.controller'
import { type ManualPublishController } from '../../controllers/knowledge-base/manual.publish.controller'
import { type ManualDownloadController } from '../../controllers/knowledge-base/manual.download.controller'
import { type ManualDeleteController } from '../../controllers/knowledge-base/manual.delete.controller'
import { type KnownErrorGetAllController } from '../../controllers/knowledge-base/known-error.get-all.controller'
import { type KnownErrorGetController } from '../../controllers/knowledge-base/known-error.get.controller'
import { type KnownErrorPostController } from '../../controllers/knowledge-base/known-error.post.controller'
import { type KnownErrorPatchController } from '../../controllers/knowledge-base/known-error.patch.controller'
import { type KnownErrorVerifyController } from '../../controllers/knowledge-base/known-error.verify.controller'
import { type KnownErrorDeleteController } from '../../controllers/knowledge-base/known-error.delete.controller'
import { type KnowledgeBaseDashboardGetController } from '../../controllers/knowledge-base/knowledge-base-dashboard.controller'
import {
	parseManualMultipartBody,
	patchKnownErrorSchema,
	patchManualSchema,
	postKnownErrorSchema,
	postManualSchema,
	publishManualSchema,
	verifyKnownErrorSchema
} from './knowledge-base.validator'

export const register = async (router: Router) => {
	const getAllManuals: ManualGetAllController = container.resolve(KnowledgeBaseDependencies.ManualGetAllController)
	const getManual: ManualGetController = container.resolve(KnowledgeBaseDependencies.ManualGetController)
	const postManual: ManualPostController = container.resolve(KnowledgeBaseDependencies.ManualPostController)
	const patchManual: ManualPatchController = container.resolve(KnowledgeBaseDependencies.ManualPatchController)
	const publishManual: ManualPublishController = container.resolve(KnowledgeBaseDependencies.ManualPublishController)
	const downloadManual: ManualDownloadController = container.resolve(
		KnowledgeBaseDependencies.ManualDownloadController
	)
	const deleteManual: ManualDeleteController = container.resolve(KnowledgeBaseDependencies.ManualDeleteController)

	const getAllKnownErrors: KnownErrorGetAllController = container.resolve(
		KnowledgeBaseDependencies.KnownErrorGetAllController
	)
	const getKnownError: KnownErrorGetController = container.resolve(KnowledgeBaseDependencies.KnownErrorGetController)
	const postKnownError: KnownErrorPostController = container.resolve(
		KnowledgeBaseDependencies.KnownErrorPostController
	)
	const patchKnownError: KnownErrorPatchController = container.resolve(
		KnowledgeBaseDependencies.KnownErrorPatchController
	)
	const verifyKnownError: KnownErrorVerifyController = container.resolve(
		KnowledgeBaseDependencies.KnownErrorVerifyController
	)
	const deleteKnownError: KnownErrorDeleteController = container.resolve(
		KnowledgeBaseDependencies.KnownErrorDeleteController
	)
	const getKnowledgeBaseDashboard: KnowledgeBaseDashboardGetController = container.resolve(
		KnowledgeBaseDependencies.DashboardController
	)

	// --- KnowledgeBase Dashboard ---
	/**
	 * @swagger
	 * /knowledge-base/dashboard:
	 *   get:
	 *     tags:
	 *       - Base de Conocimiento
	 *     summary: Obtener métricas del dashboard de base de conocimiento (manuales y errores conocidos)
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Métricas agregadas de manuales y errores conocidos.
	 */
	router.get(
		'/knowledge-base/dashboard',
		...protectedRoute,
		hasPermission(PERMISSIONS.MANUALS.READ_LIST),
		getKnowledgeBaseDashboard.run.bind(getKnowledgeBaseDashboard)
	)

	// --- Manuals ---
	/**
	 * @swagger
	 * /manuals:
	 *   get:
	 *     tags:
	 *       - Base de Conocimiento - Manuales
	 *     summary: Listar manuales técnicos
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista paginada de manuales.
	 */
	router.get(
		'/manuals/',
		...protectedRoute,
		hasPermission(PERMISSIONS.MANUALS.READ_LIST),
		criteriaConverterMiddleware,
		getAllManuals.run.bind(getAllManuals)
	)

	/**
	 * @swagger
	 * /manuals/{id}/download:
	 *   get:
	 *     tags:
	 *       - Base de Conocimiento - Manuales
	 *     summary: Descargar archivo PDF adjunto de un manual
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *           format: uuid
	 *     responses:
	 *       '200':
	 *         description: Archivo PDF del manual.
	 *       '404':
	 *         description: Manual o archivo PDF no encontrado.
	 */
	router.get(
		'/manuals/:id/download',
		...protectedRoute,
		hasPermission(PERMISSIONS.MANUALS.DOWNLOAD),
		idParamSchema,
		validateReqSchema,
		downloadManual.run.bind(downloadManual)
	)

	/**
	 * @swagger
	 * /manuals/{id}/publish:
	 *   patch:
	 *     tags:
	 *       - Base de Conocimiento - Manuales
	 *     summary: Publicar, archivar o pasar a borrador un manual
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *           format: uuid
	 *     responses:
	 *       '200':
	 *         description: Estado del manual actualizado.
	 */
	router.patch(
		'/manuals/:id/publish',
		...protectedRoute,
		hasPermission(PERMISSIONS.MANUALS.PUBLISH),
		publishManualSchema,
		validateReqSchema,
		publishManual.run.bind(publishManual)
	)

	router.get(
		'/manuals/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.MANUALS.READ),
		idParamSchema,
		validateReqSchema,
		getManual.run.bind(getManual)
	)

	/**
	 * @swagger
	 * /manuals:
	 *   post:
	 *     tags:
	 *       - Base de Conocimiento - Manuales
	 *     summary: Crear un manual técnico (Markdown y/o PDF adjunto)
	 *     security:
	 *       - bearerAuth: []
	 *     requestBody:
	 *       content:
	 *         multipart/form-data:
	 *           schema:
	 *             type: object
	 *         application/json:
	 *           schema:
	 *             type: object
	 *     responses:
	 *       '201':
	 *         description: Manual creado exitosamente.
	 */
	router.post(
		'/manuals/',
		...protectedRoute,
		hasPermission(PERMISSIONS.MANUALS.CREATE),
		manualPdfUpload('file'),
		parseManualMultipartBody,
		postManualSchema,
		validateReqSchema,
		postManual.run.bind(postManual)
	)

	router.patch(
		'/manuals/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.MANUALS.UPDATE),
		manualPdfUpload('file'),
		parseManualMultipartBody,
		patchManualSchema,
		validateReqSchema,
		patchManual.run.bind(patchManual)
	)

	router.delete(
		'/manuals/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.MANUALS.DELETE),
		idParamSchema,
		validateReqSchema,
		deleteManual.run.bind(deleteManual)
	)

	// --- Known Errors ---
	/**
	 * @swagger
	 * /known-errors:
	 *   get:
	 *     tags:
	 *       - Base de Conocimiento - Errores Conocidos
	 *     summary: Listar errores conocidos
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista paginada de errores conocidos.
	 */
	router.get(
		'/known-errors/',
		...protectedRoute,
		hasPermission(PERMISSIONS.KNOWN_ERRORS.READ_LIST),
		criteriaConverterMiddleware,
		getAllKnownErrors.run.bind(getAllKnownErrors)
	)

	/**
	 * @swagger
	 * /known-errors/{id}/verify:
	 *   patch:
	 *     tags:
	 *       - Base de Conocimiento - Errores Conocidos
	 *     summary: Verificar un error conocido
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *           format: uuid
	 *     responses:
	 *       '200':
	 *         description: Error conocido verificado exitosamente.
	 */
	router.patch(
		'/known-errors/:id/verify',
		...protectedRoute,
		hasPermission(PERMISSIONS.KNOWN_ERRORS.VERIFY),
		verifyKnownErrorSchema,
		validateReqSchema,
		verifyKnownError.run.bind(verifyKnownError)
	)

	router.get(
		'/known-errors/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.KNOWN_ERRORS.READ),
		idParamSchema,
		validateReqSchema,
		getKnownError.run.bind(getKnownError)
	)

	/**
	 * @swagger
	 * /known-errors:
	 *   post:
	 *     tags:
	 *       - Base de Conocimiento - Errores Conocidos
	 *     summary: Registrar un error conocido
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '201':
	 *         description: Error conocido registrado exitosamente.
	 */
	router.post(
		'/known-errors/',
		...protectedRoute,
		hasPermission(PERMISSIONS.KNOWN_ERRORS.CREATE),
		postKnownErrorSchema,
		validateReqSchema,
		postKnownError.run.bind(postKnownError)
	)

	router.patch(
		'/known-errors/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.KNOWN_ERRORS.UPDATE),
		patchKnownErrorSchema,
		validateReqSchema,
		patchKnownError.run.bind(patchKnownError)
	)

	router.delete(
		'/known-errors/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.KNOWN_ERRORS.DELETE),
		idParamSchema,
		validateReqSchema,
		deleteKnownError.run.bind(deleteKnownError)
	)
}
