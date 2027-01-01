import { type NextFunction, type Request, type Response } from 'express'
import { verify, type JwtPayload } from 'jsonwebtoken'
import { config } from '../../../Contexts/Shared/infrastructure/config'
import { JWT_ALGORITHM, JWT_ISSUER } from '../../../Contexts/Auth/domain/service/GenerateToken'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { type Controller } from '../controller'
import { type TokenDenylistService } from '../../../Contexts/Auth/domain/service/TokenDenylistService'

/**
 * Controller for user logout.
 */
export class AuthLogoutController implements Controller {
	private readonly tokenDenylistService: TokenDenylistService
	constructor({ tokenDenylistService }: { tokenDenylistService: TokenDenylistService }) {
		this.tokenDenylistService = tokenDenylistService
	}

	private extractBearerToken(authorizationHeader: string | undefined): string | undefined {
		if (!authorizationHeader || typeof authorizationHeader !== 'string') {
			return undefined
		}
		const match = /^Bearer\s+(.+)$/i.exec(authorizationHeader.trim())
		return match?.[1]?.trim() || undefined
	}

	private async revokeIfValid(token: string | undefined, secret: string, fallbackTtlSeconds: number): Promise<void> {
		if (!token) {
			return
		}
		let payload: string | JwtPayload
		try {
			payload = verify(token, secret, { algorithms: [JWT_ALGORITHM], issuer: JWT_ISSUER })
		} catch {
			return
		}
		const exp = typeof payload === 'object' && payload !== null ? payload.exp : undefined
		const remainingSeconds =
			typeof exp === 'number' && Number.isFinite(exp) ? Math.ceil(exp - Date.now() / 1000) : fallbackTtlSeconds
		if (remainingSeconds > 0) {
			await this.tokenDenylistService.addToDenylist(token, remainingSeconds)
		}
	}

	/**
	 * Handles the user logout request.
	 * It adds validated access and refresh tokens to a denylist and clears cookies using matching options.
	 * @param {Request} req - The Express request object.
	 * @param {Response} res - The Express response object.
	 * @param {NextFunction} next - The Express next middleware function.
	 * @returns {Promise<void>} A promise that resolves when the response is sent or an error is passed to the next middleware.
	 */
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const accessToken =
				this.extractBearerToken(req.headers?.authorization) ?? (req.cookies?.accessToken as string | undefined)
			const refreshToken = req.cookies?.refreshToken as string | undefined

			await this.revokeIfValid(accessToken, config.accessTokenSecret, config.accessTokenExpiresIn * 60)
			await this.revokeIfValid(
				refreshToken,
				config.refreshTokenSecret,
				60 * 60 * 24 * config.refreshTokenExpiresIn
			)

			const cookieOptions = {
				httpOnly: true,
				secure: config.isProd,
				sameSite: 'strict' as const
			}

			res.status(httpStatus[200].statusCode)
				.clearCookie('refreshToken', cookieOptions)
				.clearCookie('accessToken', cookieOptions)
				.send({ message: 'Sesión cerrada exitosamente' })
		} catch (error) {
			next(error)
		}
	}
}
