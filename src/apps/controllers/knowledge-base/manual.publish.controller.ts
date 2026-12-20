import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { InvalidArgumentError } from '../../../Contexts/Shared/domain/errors/ApiError'
import { type ManualPublisher } from '../../../Contexts/KnowledgeBase/Manual/application/ManualPublisher'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class ManualPublishController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser | undefined
			if (!user?.sub) {
				throw new InvalidArgumentError('Usuario autenticado requerido.')
			}

			const id = String(req.params.id)
			const publisher: ManualPublisher = container.resolve(KnowledgeBaseDependencies.ManualPublisher)
			await publisher.run({
				id,
				status: req.body?.status,
				updatedByUserId: user.sub
			})

			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.MANUAL_PUBLISHED
			})
		} catch (error) {
			next(error)
		}
	}
}
