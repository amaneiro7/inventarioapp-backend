import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type KnownErrorFinderAll } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorFinderAll'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'

export class KnownErrorGetAllController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const finderAll: KnownErrorFinderAll = container.resolve(KnowledgeBaseDependencies.KnownErrorFinderAll)
			const data = await finderAll.run(req.criteria!)
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
