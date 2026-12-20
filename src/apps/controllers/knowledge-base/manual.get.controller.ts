import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type ManualFinder } from '../../../Contexts/KnowledgeBase/Manual/application/ManualFinder'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'

export class ManualGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const finder: ManualFinder = container.resolve(KnowledgeBaseDependencies.ManualFinder)
			const data = await finder.run({ id })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
