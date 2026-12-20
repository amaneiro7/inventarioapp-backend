import { type Router } from 'express'
import { type OperatingSystemGetAllController } from '../../controllers/operating-system/operating-system.get-all.controller'
import { type OperatingSystemGetController } from '../../controllers/operating-system/operating-system.get.controller'
import { type OperatingSystemPostController } from '../../controllers/operating-system/operating-system.post.controller'
import { type OperatingSystemPatchController } from '../../controllers/operating-system/operating-system.patch.controller'
import { type OperatingSystemDeleteController } from '../../controllers/operating-system/operating-system.delete.controller'

import { container } from '../../di/container'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { OperatingSystemDependencies } from '../../di/operating-system/operating-system.di'
import { criteriaConverterMiddleware } from '../../Middleware/criteriaConverterMiddleware'
import { hasPermission } from '../../Middleware/authorization'
import { validateReqSchema } from '../../Middleware/validatorSchema'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'
import {
	operatingSystemIdParamSchema,
	patchOperatingSystemSchema,
	postOperatingSystemSchema
} from './operating-system.validator'

export const register = async (router: Router) => {
	const getAllController: OperatingSystemGetAllController = container.resolve(
		OperatingSystemDependencies.GetAllController
	)
	const getController: OperatingSystemGetController = container.resolve(OperatingSystemDependencies.GetController)
	const postController: OperatingSystemPostController = container.resolve(OperatingSystemDependencies.PostController)
	const patchController: OperatingSystemPatchController = container.resolve(
		OperatingSystemDependencies.PatchController
	)
	const deleteController: OperatingSystemDeleteController = container.resolve(
		OperatingSystemDependencies.DeleteController
	)

	/**
	 * @swagger
	 * /operatingsystems:
	 *   get:
	 *     tags:
	 *       - Sistemas Operativos
	 *     summary: Obtener todos los sistemas operativos
	 *     description: Devuelve una lista de todos los sistemas operativos disponibles.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista de sistemas operativos obtenida con éxito.
	 */
	router.get(
		'/operatingsystems/',
		...protectedRoute,
		hasPermission(PERMISSIONS.OPERATING_SYSTEM.READ_LIST),
		criteriaConverterMiddleware,
		getAllController.run.bind(getAllController)
	)

	/**
	 * @swagger
	 * /operatingsystems/{id}:
	 *   get:
	 *     tags:
	 *       - Sistemas Operativos
	 *     summary: Obtener una versión de sistema operativo por ID
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *     responses:
	 *       '200':
	 *         description: Versión de sistema operativo encontrada.
	 *       '404':
	 *         description: Versión de sistema operativo no encontrada.
	 */
	router.get(
		'/operatingsystems/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.OPERATING_SYSTEM.READ),
		operatingSystemIdParamSchema,
		validateReqSchema,
		getController.run.bind(getController)
	)

	/**
	 * @swagger
	 * /operatingsystems:
	 *   post:
	 *     tags:
	 *       - Sistemas Operativos
	 *     summary: Registrar una nueva versión de sistema operativo
	 *     description: Crea una nueva versión de sistema operativo asociada a una familia existente.
	 *     security:
	 *       - bearerAuth: []
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         application/json:
	 *           schema:
	 *             type: object
	 *             required:
	 *               - name
	 *               - operatingSystemFamilyId
	 *             properties:
	 *               name:
	 *                 type: string
	 *                 example: Windows 11 24H2
	 *               operatingSystemFamilyId:
	 *                 type: string
	 *                 example: windows-11
	 *               version:
	 *                 type: string
	 *                 nullable: true
	 *                 example: 24H2
	 *               buildNumber:
	 *                 type: string
	 *                 nullable: true
	 *                 example: 26100
	 *     responses:
	 *       '201':
	 *         description: Versión de sistema operativo creada exitosamente.
	 *       '400':
	 *         description: Datos inválidos o duplicados.
	 *       '404':
	 *         description: La familia de sistema operativo no existe.
	 */
	router.post(
		'/operatingsystems/',
		...protectedRoute,
		hasPermission(PERMISSIONS.OPERATING_SYSTEM.CREATE),
		postOperatingSystemSchema,
		validateReqSchema,
		postController.run.bind(postController)
	)

	/**
	 * @swagger
	 * /operatingsystems/{id}:
	 *   patch:
	 *     tags:
	 *       - Sistemas Operativos
	 *     summary: Actualizar una versión de sistema operativo
	 *     description: Permite actualizar nombre, versión, número de compilación o familia de sistema operativo.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         application/json:
	 *           schema:
	 *             type: object
	 *             properties:
	 *               name:
	 *                 type: string
	 *               operatingSystemFamilyId:
	 *                 type: string
	 *               version:
	 *                 type: string
	 *                 nullable: true
	 *               buildNumber:
	 *                 type: string
	 *                 nullable: true
	 *     responses:
	 *       '200':
	 *         description: Versión de sistema operativo actualizada exitosamente.
	 *       '400':
	 *         description: Datos inválidos o duplicados.
	 *       '404':
	 *         description: Versión o familia de sistema operativo no encontrada.
	 */
	router.patch(
		'/operatingsystems/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.OPERATING_SYSTEM.UPDATE),
		patchOperatingSystemSchema,
		validateReqSchema,
		patchController.run.bind(patchController)
	)

	/**
	 * @swagger
	 * /operatingsystems/{id}:
	 *   delete:
	 *     tags:
	 *       - Sistemas Operativos
	 *     summary: Eliminar una versión de sistema operativo
	 *     description: Elimina una versión de sistema operativo siempre que no esté asignada a equipos ni reglas de migración.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *     responses:
	 *       '200':
	 *         description: Versión de sistema operativo eliminada exitosamente.
	 *       '400':
	 *         description: No se puede eliminar porque tiene registros asociados.
	 *       '404':
	 *         description: Versión de sistema operativo no encontrada.
	 */
	router.delete(
		'/operatingsystems/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.OPERATING_SYSTEM.DELETE),
		operatingSystemIdParamSchema,
		validateReqSchema,
		deleteController.run.bind(deleteController)
	)
}
