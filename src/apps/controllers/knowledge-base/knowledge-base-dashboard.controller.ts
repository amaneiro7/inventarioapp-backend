import { type NextFunction, type Request, type Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { type KnowledgeBaseDashboard } from '../../../Contexts/KnowledgeBase/Shared/application/KnowledgeBaseDashboard'
import { type Controller } from '../controller'

export class KnowledgeBaseDashboardGetController implements Controller {
	private readonly knowledgeBaseDashboard: KnowledgeBaseDashboard

	constructor({ knowledgeBaseDashboard }: { knowledgeBaseDashboard: KnowledgeBaseDashboard }) {
		this.knowledgeBaseDashboard = knowledgeBaseDashboard
	}

	async run(_req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const dashboard = await this.knowledgeBaseDashboard.run()
			res.status(httpStatus[200].statusCode).json(dashboard)
		} catch (error) {
			next(error)
		}
	}
}
