import { type Router } from 'express'
import { type SiteGetAllController } from '../../controllers/location/site.get-all.controller'
import { type SitePostController } from '../../controllers/location/site.post.controller'
import { type SitePatchController } from '../../controllers/location/site.patch.controller'
import { type SiteGetController } from '../../controllers/location/site.get.controller'

import { container } from '../../di/container'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { SiteDependencies } from '../../di/location/site.di'
import { criteriaConverterMiddleware } from '../../Middleware/criteriaConverterMiddleware'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'
import { hasPermission } from '../../Middleware/authorization'
import { idParamSchema } from '../../Middleware/commonValidators'
import { validateReqSchema } from '../../Middleware/validatorSchema'
import { patchSiteSchema, postSiteSchema } from './site.validator'

export const register = async (router: Router) => {
	const getAllController: SiteGetAllController = container.resolve(SiteDependencies.GetAllController)
	const getController: SiteGetController = container.resolve(SiteDependencies.GetController)
	const postController: SitePostController = container.resolve(SiteDependencies.PostController)
	const patchController: SitePatchController = container.resolve(SiteDependencies.PatchController)

	/**
	 * @swagger
	 * /sites:
	 *   get:
	 *     tags:
	 *       - Ubicaciones - Sitios
	 *     summary: Obtener todos los sitios
	 *     description: Devuelve una lista de todos los sitios (ej. agencias, oficinas).
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista de sitios obtenida con éxito.

	 */
	router.get(
		'/sites/',
		...protectedRoute,
		hasPermission(PERMISSIONS.SITES.READ_LIST),
		criteriaConverterMiddleware,
		getAllController.run.bind(getAllController)
	)

	/**
	 * @swagger
	 * /sites/{id}:
	 *   get:
	 *     tags:
	 *       - Ubicaciones - Sitios
	 *     summary: Obtener un sitio por ID
	 *     description: Devuelve los detalles de un sitio específico.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *         description: ID del sitio.
	 *     responses:
	 *       '200':
	 *         description: Detalles del sitio.
	 *       '404':
	 *         description: Sitio no encontrado.
	 */
	router.get(
		'/sites/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.SITES.READ),
		idParamSchema,
		validateReqSchema,
		getController.run.bind(getController)
	)

	/**
	 * @swagger
	 * /sites:
	 *   post:
	 *     tags:
	 *       - Ubicaciones - Sitios
	 *     summary: Crear un nuevo sitio
	 *     description: Añade un nuevo sitio al sistema.
	 *     security:
	 *       - bearerAuth: []
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         application/json:
	 *           schema:
	 *             $ref: '#/components/schemas/Site'
	 *     responses:
	 *       '201':
	 *         description: Sitio creado con éxito.
	 *       '400':
	 *         description: Datos de entrada no válidos.
	 */
	router.post(
		'/sites/',
		...protectedRoute,
		hasPermission(PERMISSIONS.SITES.CREATE),
		postSiteSchema,
		validateReqSchema,
		postController.run.bind(postController)
	)

	/**
	 * @swagger
	 * /sites/{id}:
	 *   patch:
	 *     tags:
	 *       - Ubicaciones - Sitios
	 *     summary: Actualizar un sitio existente
	 *     description: Actualiza el nombre, dirección, ciudad o coordenadas de un sitio específico.
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema:
	 *           type: string
	 *         description: ID del sitio a actualizar.
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         application/json:
	 *           schema:
	 *             $ref: '#/components/schemas/Site'
	 *     responses:
	 *       '200':
	 *         description: Sitio actualizado con éxito.
	 *       '400':
	 *         description: Datos inválidos (ej. solo se envió una de las dos coordenadas).
	 *       '404':
	 *         description: Sitio no encontrado.
	 */
	router.patch(
		'/sites/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.SITES.UPDATE),
		patchSiteSchema,
		validateReqSchema,
		patchController.run.bind(patchController)
	)
}
