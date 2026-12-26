import type { NextFunction, Request, Response } from 'express'
import { container } from '../di/container'
import { AccessPolicyDependencies } from '../di/access-control/access-policy.di'
import { AuthenticationRequiredError } from '../../Contexts/AccessControl/Permission/domain/errors/AuthenticationRequiredError'
import { ForbiddenError } from '../../Contexts/Shared/domain/errors/ForbiddenError'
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

/**
 * @function hasAnyPermission
 * @description Crea un middleware de Express que verifica si el usuario autenticado
 * posee al menos uno de los permisos indicados (útil para rutas compartidas entre Portal y consola interna).
 */
export const hasAnyPermission = (requiredPermissionNames: string[]) => {
	return async (req: Request, _res: Response, next: NextFunction) => {
		try {
			const userPayload = req.user as JwtPayloadUser | undefined
			if (!userPayload) {
				throw new AuthenticationRequiredError()
			}
			const authorizationService: UserAuthorizationService = container.resolve(
				AccessPolicyDependencies.UserAuthorizationService
			)
			if (authorizationService.isAdmin(userPayload)) {
				next()
				return
			}
			const userPermissions = await authorizationService.getUserPermissionNames(userPayload)
			const allowed = requiredPermissionNames.some(perm => userPermissions.has(perm))
			if (!allowed) {
				throw new ForbiddenError(
					`No tienes ninguno de los permisos requeridos (${requiredPermissionNames.join(', ')}).`
				)
			}
			next()
		} catch (error) {
			next(error)
		}
	}
}
