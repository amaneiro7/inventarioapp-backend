import { validateReqSchema } from '../../Middleware/validatorSchema'
import { loginSchema } from './auth.validator'
import { type Router, type Request, type Response, type NextFunction } from 'express'
import { container } from '../../di/container'
import { StrategyOptions } from '../../../Contexts/Auth/infrastructure/passport/strategy-options'
import { AuthDependencies } from '../../di/auth/auth.di'
import { authenticateRefreshToken } from '../../Middleware/authenticateRefreshToken'
import { loginLimiter, refreshTokenLimiter } from '../../Middleware/loginRateLimit'
import { InvalidCredentialsError } from '../../../Contexts/Auth/domain/error/InvalidCredentialsError'
import { type UserDto } from '../../../Contexts/User/user/domain/entity/User.dto'
import { type AuthLoginController } from '../../controllers/auth/auth.login.controller'
import { type AuthLogoutController } from '../../controllers/auth/auth.logout.controller'
import { type AuthRefreshTokenController } from '../../controllers/auth/auth.refreshtoken.controller'
import { AuthMePermissionsController } from '../../controllers/auth/auth.me.permissions.controller'
import { protectedRoute } from '../../Middleware/protectedRoute'
import passport from 'passport'

export const register = async (router: Router) => {
	const authLoginController: AuthLoginController = container.resolve(AuthDependencies.LoginController)
	const authLogoutController: AuthLogoutController = container.resolve(AuthDependencies.LogoutController)
	const authRefreshTokenController: AuthRefreshTokenController = container.resolve(
		AuthDependencies.RefreshTokenController
	)
	const authMePermissionsController: AuthMePermissionsController = container.resolve(
		AuthDependencies.AuthMePermissionsController
	)

	/**
	 * @swagger
	 * /auth/login/local:
	 *   post:
	 *     tags:
	 *       - Autenticación
	 *     summary: Iniciar sesión de usuario
	 *     description: Autentica a un usuario con su email y contraseña, devolviendo tokens de acceso y refresco.
	 *     requestBody:
	 *       required: true
	 *       content:
	 *         application/json:
	 *           schema:
	 *             $ref: '#/components/schemas/UserLogin'
	 *     responses:
	 *       '200':
	 *         description: Autenticación exitosa.
	 *         content:
	 *           application/json:
	 *             schema:
	 *               type: object
	 *               properties:
	 *                 accessToken:
	 *                   type: string
	 *                   example: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
	 *       '401':
	 *         description: No autorizado, credenciales incorrectas.
	 */
	router.post(
		'/auth/login/local',
		loginLimiter,
		loginSchema,
		validateReqSchema,
		(req: Request, res: Response, next: NextFunction) => {
			passport.authenticate(StrategyOptions.LOCAL, { session: false }, (err: Error, user: UserDto | false) => {
				if (err) {
					return next(err)
				}
				if (!user) {
					// You can create a more specific error here if you want
					return next(new InvalidCredentialsError())
				}
				req.user = user
				next()
			})(req, res, next)
		},
		authLoginController.run.bind(authLoginController)
	)

	router.post(
		'/auth/login/ldap',
		loginLimiter,
		loginSchema,
		validateReqSchema,
		(req: Request, res: Response, next: NextFunction) => {
			passport.authenticate(StrategyOptions.LDAP, { session: false }, (err: Error, user: UserDto | false) => {
				if (err) {
					return next(err)
				}
				if (!user) {
					// You can create a more specific error here if you want
					return next(new InvalidCredentialsError())
				}
				req.user = user
				next()
			})(req, res, next)
		},
		authLoginController.run.bind(authLoginController)
	)

	/**
	 * @swagger
	 * /auth/refresh-token:
	 *   post:
	 *     tags: [Autenticación]
	 *     summary: Refrescar token de acceso con rotación de refresh token
	 *     description: Valida la cookie `refreshToken`, revoca el token consumido, emite un nuevo `refreshToken` en cookie HttpOnly y devuelve un nuevo `accessToken`.
	 *     responses:
	 *       '200':
	 *         description: Token de acceso refrescado y refresh token rotado con éxito.
	 *         content:
	 *           application/json:
	 *             schema:
	 *               type: object
	 *               properties:
	 *                 accessToken:
	 *                   type: string
	 *       '401':
	 *         description: No autorizado, token de refresco inválido o expirado.
	 *   get:
	 *     deprecated: true
	 *     tags: [Autenticación]
	 *     summary: Refrescar token de acceso (legado, usar POST)
	 *     description: Endpoint mantenido temporalmente por compatibilidad con el frontend actual; ejecuta exactamente la misma rotación que POST.
	 *     responses:
	 *       '200':
	 *         description: Token de acceso refrescado con éxito.
	 *       '401':
	 *         description: No autorizado, token de refresco inválido o expirado.
	 */
	router.post(
		'/auth/refresh-token',
		refreshTokenLimiter,
		authenticateRefreshToken,
		authRefreshTokenController.run.bind(authRefreshTokenController)
	)
	router.get(
		'/auth/refresh-token',
		refreshTokenLimiter,
		authenticateRefreshToken,
		authRefreshTokenController.run.bind(authRefreshTokenController)
	)

	/**
	 * @swagger
	 * /auth/me/permissions:
	 *   get:
	 *     tags: [Autenticación]
	 *     summary: Obtener permisos y alcance ABAC del usuario actual
	 *     description: Devuelve los permisos asignados al usuario autenticado y sus categorías permitidas (`allowedCategoryIds`, o `null` si no tiene restricción).
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Permisos y alcance de categorías obtenidos con éxito.
	 *       '401':
	 *         description: No autorizado.
	 */
	router.get(
		'/auth/me/permissions',
		...protectedRoute,
		authMePermissionsController.run.bind(authMePermissionsController)
	)

	/**
	 * @swagger
	 * /auth/logout:
	 *   post:
	 *     tags: [Autenticación]
	 *     summary: Cerrar sesión de usuario
	 *     description: Invalida el token de refresco del usuario, cerrando la sesión de forma segura.
	 *     responses:
	 *       '200':
	 *         description: Sesión cerrada con éxito.
	 */
	router.post('/auth/logout', authLogoutController.run.bind(authLogoutController))
}
