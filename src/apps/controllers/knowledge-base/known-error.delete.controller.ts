import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type KnownErrorRemover } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorRemover'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class KnownErrorDeleteController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const user = req.user as JwtPayloadUser | undefined
			const remover: KnownErrorRemover = container.resolve(KnowledgeBaseDependencies.KnownErrorRemover)
			await remover.run({ id, user })

			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.KNOWN_ERROR_DELETED
			})
		} catch (error) {
			next(error)
		}
	}
}
