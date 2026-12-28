import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type ManualRemover } from '../../../Contexts/KnowledgeBase/Manual/application/ManualRemover'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class ManualDeleteController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const user = req.user as JwtPayloadUser | undefined
			const remover: ManualRemover = container.resolve(KnowledgeBaseDependencies.ManualRemover)
			await remover.run({ id, user })

			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.MANUAL_DELETED
			})
		} catch (error) {
			next(error)
		}
	}
}
