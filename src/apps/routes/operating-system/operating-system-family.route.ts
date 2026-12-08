import type { Router } from 'express'
import type { OperatingSystemFamilyGetAllController } from '../../controllers/operating-system/operating-system-family.get-all.controller'
import { container } from '../../di/container'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { OperatingSystemFamilyDependencies } from '../../di/operating-system/operating-system-family.di'
import { criteriaConverterMiddleware } from '../../Middleware/criteriaConverterMiddleware'
import { hasPermission } from '../../Middleware/authorization'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'

export const register = async (router: Router) => {
	const getAllController: OperatingSystemFamilyGetAllController = container.resolve(
		OperatingSystemFamilyDependencies.GetAllController
	)

	/**
	 * @swagger
	 * /operatingsystemFamilies:
	 *   get:
	 *     tags:
	 *       - Familia Sistemas Operativos
	 *     summary: Obtener todas las familias de los sistemas operativos
	 *     description: Devuelve una lista de todos las familias sistemas operativos disponibles.
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista de familias sistemas operativos obtenida con éxito.
	 */
	router.get(
		'/operatingsystemfamilies/',
		...protectedRoute,
		hasPermission(PERMISSIONS.OPERATING_SYSTEM.READ_LIST),
		criteriaConverterMiddleware,
		getAllController.run.bind(getAllController)
	)
}
