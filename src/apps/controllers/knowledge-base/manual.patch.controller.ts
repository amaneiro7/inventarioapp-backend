import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { InvalidArgumentError } from '../../../Contexts/Shared/domain/errors/ApiError'
import { type ManualUpdater } from '../../../Contexts/KnowledgeBase/Manual/application/ManualUpdater'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class ManualPatchController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser | undefined
			if (!user?.sub) {
				throw new InvalidArgumentError('Usuario autenticado requerido.')
			}

			const id = String(req.params.id)
			const updater: ManualUpdater = container.resolve(KnowledgeBaseDependencies.ManualUpdater)
			const file = req.file ? { buffer: req.file.buffer, originalname: req.file.originalname } : undefined

			await updater.run({
				id,
				params: req.body,
				updatedByUserId: user.sub,
				file
			})

			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.MANUAL_UPDATED
			})
		} catch (error) {
			next(error)
		}
	}
}
