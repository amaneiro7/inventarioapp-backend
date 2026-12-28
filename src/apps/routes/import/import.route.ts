import { type Router } from 'express'
import { container } from '../../di/container'
import { ImportDependencies } from '../../di/import/import.di'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { hasPermission } from '../../Middleware/authorization'
import { importExcelUpload } from '../../Middleware/importExcelUpload'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'
import type { ImportDevicesPreviewController } from '../../controllers/import/import.devices-preview.controller'
import type { ImportDevicesApplyController } from '../../controllers/import/import.devices-apply.controller'
import type { ImportAliasesGetAllController } from '../../controllers/import/import.aliases-get-all.controller'
import type { ImportAliasesUpsertController } from '../../controllers/import/import.aliases-upsert.controller'
import type { ImportAliasesDeleteController } from '../../controllers/import/import.aliases-delete.controller'

/**
 * @swagger
 * tags:
 *   name: Imports
 *   description: Importación y sincronización masiva asistida de equipos desde Excel/PowerShell
 */
export const register = (router: Router) => {
	const previewController = container.resolve<ImportDevicesPreviewController>(ImportDependencies.PreviewController)
	const applyController = container.resolve<ImportDevicesApplyController>(ImportDependencies.ApplyController)
	const aliasesGetAllController = container.resolve<ImportAliasesGetAllController>(
		ImportDependencies.AliasesGetAllController
	)
	const aliasesUpsertController = container.resolve<ImportAliasesUpsertController>(
		ImportDependencies.AliasesUpsertController
	)
	const aliasesDeleteController = container.resolve<ImportAliasesDeleteController>(
		ImportDependencies.AliasesDeleteController
	)

	/**
	 * @swagger
	 * /imports/devices/preview:
	 *   post:
	 *     summary: Ejecutar dry-run de importación masiva de equipos desde Excel (.xlsx)
	 *     tags: [Imports]
	 *     security:
	 *       - bearerAuth: []
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         multipart/form-data:
	 *           schema:
	 *             type: object
	 *             required: [file]
	 *             properties:
	 *               file:
	 *                 type: string
	 *                 format: binary
	 *               inlineAliases:
	 *                 type: string
	 *                 description: JSON array opcional de alias temporales para previsualizar
	 *               defaultHardDriveTypeId:
	 *                 type: string
	 *     responses:
	 *       200:
	 *         description: Reporte de vista previa con diff, dependencias sin resolver y resumen de hoja Errores
	 *       400:
	 *         description: Archivo inválido o estructura incorrecta
	 *       403:
	 *         description: Sin permiso imports:preview
	 */
	router.post(
		'/imports/devices/preview',
		...protectedRoute,
		hasPermission(PERMISSIONS.IMPORTS.PREVIEW),
		importExcelUpload('file'),
		previewController.run.bind(previewController)
	)

	/**
	 * @swagger
	 * /imports/devices/apply:
	 *   post:
	 *     summary: Aplicar importación y sincronización masiva de equipos desde Excel (.xlsx)
	 *     tags: [Imports]
	 *     security:
	 *       - bearerAuth: []
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         multipart/form-data:
	 *           schema:
	 *             type: object
	 *             required: [file]
	 *             properties:
	 *               file:
	 *                 type: string
	 *                 format: binary
	 *               inlineAliases:
	 *                 type: string
	 *                 description: JSON array opcional de alias a aplicar (y persistir si persistInlineAliases=true)
	 *               persistInlineAliases:
	 *                 type: boolean
	 *               rowNumbers:
	 *                 type: string
	 *                 description: JSON array opcional con números de fila específicos a aplicar
	 *               defaultHardDriveTypeId:
	 *                 type: string
	 *     responses:
	 *       200:
	 *         description: Resumen y reporte detallado (applied, pendingReview, unresolvedDependencies, failed y errorsSheet)
	 *       403:
	 *         description: Sin permiso imports:apply
	 */
	router.post(
		'/imports/devices/apply',
		...protectedRoute,
		hasPermission(PERMISSIONS.IMPORTS.APPLY),
		importExcelUpload('file'),
		applyController.run.bind(applyController)
	)

	/**
	 * @swagger
	 * /imports/aliases:
	 *   get:
	 *     summary: Listar alias persistidos de importación masiva
	 *     tags: [Imports]
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: query
	 *         name: entityType
	 *         schema:
	 *           type: string
	 *     responses:
	 *       200:
	 *         description: Lista de alias
	 */
	router.get(
		'/imports/aliases',
		...protectedRoute,
		hasPermission(PERMISSIONS.IMPORTS.READ_ALIASES),
		aliasesGetAllController.run.bind(aliasesGetAllController)
	)

	/**
	 * @swagger
	 * /imports/aliases:
	 *   post:
	 *     summary: Crear o actualizar alias de importación masiva
	 *     tags: [Imports]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Alias guardados
	 */
	router.post(
		'/imports/aliases',
		...protectedRoute,
		hasPermission(PERMISSIONS.IMPORTS.MANAGE_ALIASES),
		aliasesUpsertController.run.bind(aliasesUpsertController)
	)

	/**
	 * @swagger
	 * /imports/aliases/{id}:
	 *   delete:
	 *     summary: Eliminar un alias de importación masiva
	 *     tags: [Imports]
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *     responses:
	 *       200:
	 *         description: Alias eliminado
	 *       404:
	 *         description: Alias no encontrado
	 */
	router.delete(
		'/imports/aliases/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.IMPORTS.MANAGE_ALIASES),
		aliasesDeleteController.run.bind(aliasesDeleteController)
	)
}
