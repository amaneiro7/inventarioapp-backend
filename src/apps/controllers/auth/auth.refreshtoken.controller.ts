import { type NextFunction, type Request, type Response } from 'express'
import { type Controller } from '../controller'
import { type AuthRefreshTokenUseCase } from '../../../Contexts/Auth/application/AuthRefhreshTokenUseCase'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type TokenDenylistService } from '../../../Contexts/Auth/domain/service/TokenDenylistService'
import { config } from '../../../Contexts/Shared/infrastructure/config'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { ApiError } from '../../../Contexts/Shared/domain/errors/ApiError'
import { ERROR_MESSAGES } from '../../constants/messages'

/**
 * Controller for refreshing authentication tokens with refresh-token rotation.
 */
export class AuthRefreshTokenController implements Controller {
	private readonly refreshTokenUseCase: AuthRefreshTokenUseCase
	private readonly tokenDenylistService: TokenDenylistService

	constructor({
		refreshTokenUseCase,
		tokenDenylistService
	}: {
		refreshTokenUseCase: AuthRefreshTokenUseCase
		tokenDenylistService: TokenDenylistService
	}) {
		this.refreshTokenUseCase = refreshTokenUseCase
		this.tokenDenylistService = tokenDenylistService
	}

	/**
	 * Handles the token refresh request.
	 * Revokes the consumed refresh token and sets the newly rotated refresh token cookie.
	 */
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const jwtToken = req?.user as JwtPayloadUser
			if (!jwtToken) throw new ApiError(httpStatus[401].statusCode, ERROR_MESSAGES.TOKEN_NOT_PROVIDED)

			const { user, accessToken, refreshToken: newRefreshToken } = await this.refreshTokenUseCase.run(jwtToken)

			const previousRefreshToken = req.cookies?.refreshToken as string | undefined
			if (previousRefreshToken) {
				const fallbackTtlSeconds = 60 * 60 * 24 * config.refreshTokenExpiresIn
				const remainingSeconds =
					typeof jwtToken.exp === 'number' && Number.isFinite(jwtToken.exp)
						? Math.ceil(jwtToken.exp - Date.now() / 1000)
						: fallbackTtlSeconds
				if (remainingSeconds > 0) {
					await this.tokenDenylistService.addToDenylist(previousRefreshToken, remainingSeconds)
				}
			}

			res.status(httpStatus[200].statusCode)
				.cookie('refreshToken', newRefreshToken, {
					httpOnly: true,
					secure: config.isProd,
					sameSite: 'strict',
					maxAge: 1000 * 60 * 60 * 24 * config.refreshTokenExpiresIn
				})
				.send({
					user,
					accessToken
				})
		} catch (error) {
			next(error)
		}
	}
}
