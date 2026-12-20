import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type KnownErrorFinder } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorFinder'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'

export class KnownErrorGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const finder: KnownErrorFinder = container.resolve(KnowledgeBaseDependencies.KnownErrorFinder)
			const data = await finder.run({ id })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
