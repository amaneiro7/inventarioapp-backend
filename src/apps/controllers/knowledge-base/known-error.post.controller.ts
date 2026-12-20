import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { InvalidArgumentError } from '../../../Contexts/Shared/domain/errors/ApiError'
import { type KnownErrorCreator } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorCreator'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class KnownErrorPostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser | undefined
			if (!user?.sub) {
				throw new InvalidArgumentError('Usuario autenticado requerido.')
			}

			const creator: KnownErrorCreator = container.resolve(KnowledgeBaseDependencies.KnownErrorCreator)
			const result = await creator.run({
				...req.body,
				reportedByUserId: user.sub
			})

			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.KNOWN_ERROR_CREATED,
				id: result.id
			})
		} catch (error) {
			next(error)
		}
	}
}
