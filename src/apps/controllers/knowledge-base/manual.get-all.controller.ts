import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type ManualFinderAll } from '../../../Contexts/KnowledgeBase/Manual/application/ManualFinderAll'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'

export class ManualGetAllController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const finderAll: ManualFinderAll = container.resolve(KnowledgeBaseDependencies.ManualFinderAll)
			const data = await finderAll.run(req.criteria!)
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
