import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { InvalidArgumentError } from '../../../Contexts/Shared/domain/errors/ApiError'
import { type ManualCreator } from '../../../Contexts/KnowledgeBase/Manual/application/ManualCreator'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class ManualPostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser | undefined
			if (!user?.sub) {
				throw new InvalidArgumentError('Usuario autenticado requerido.')
			}

			const creator: ManualCreator = container.resolve(KnowledgeBaseDependencies.ManualCreator)
			const file = req.file ? { buffer: req.file.buffer, originalname: req.file.originalname } : undefined
			const result = await creator.run({
				params: {
					...req.body,
					authorUserId: user.sub
				},
				file
			})

			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.MANUAL_CREATED,
				id: result.id
			})
		} catch (error) {
			next(error)
		}
	}
}
