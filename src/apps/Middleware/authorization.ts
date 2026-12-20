import type { NextFunction, Request, Response } from 'express'
import { container } from '../di/container'
import { AccessPolicyDependencies } from '../di/access-control/access-policy.di'
import type { JwtPayloadUser } from '../../Contexts/Auth/domain/service/GenerateToken'
import type { UserAuthorizationService } from '../../Contexts/AccessControl/AccessPolicy/application/UserAuthorizationService'

/**
 * @function hasPermission
 * @description Crea un middleware de Express que verifica si el usuario autenticado
 * tiene un permiso específico requerido para acceder a la ruta.
 *
 * @param {string} requiredPermissionName El nombre del permiso necesario (ej: 'user:create').
 * @returns {(req: Request, res: Response, next: NextFunction) => Promise<void>} Un middleware asíncrono (req, res, next).
 */
export const hasPermission = (requiredPermissionName: string) => {
	return async (req: Request, _res: Response, next: NextFunction) => {
		try {
			const userPayload = req.user as JwtPayloadUser | undefined
			const authorizationService: UserAuthorizationService = container.resolve(
				AccessPolicyDependencies.UserAuthorizationService
			)
			await authorizationService.assertHasPermission(userPayload, requiredPermissionName)
			next()
		} catch (error) {
			next(error)
		}
	}
}
