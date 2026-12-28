import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type KnownErrorUpdater } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorUpdater'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class KnownErrorPatchController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const user = req.user as JwtPayloadUser | undefined
			const updater: KnownErrorUpdater = container.resolve(KnowledgeBaseDependencies.KnownErrorUpdater)
			await updater.run({ id, params: req.body, user })

			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.KNOWN_ERROR_UPDATED
			})
		} catch (error) {
			next(error)
		}
	}
}
