import { type NextFunction, type Request, type Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { type SoftwareDashboard } from '../../../Contexts/Software/Software/application/SoftwareDashboard'
import { type Controller } from '../controller'

export class SoftwareDashboardGetController implements Controller {
	private readonly softwareDashboard: SoftwareDashboard

	constructor({ softwareDashboard }: { softwareDashboard: SoftwareDashboard }) {
		this.softwareDashboard = softwareDashboard
	}

	async run(_req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const dashboard = await this.softwareDashboard.run()
			res.status(httpStatus[200].statusCode).json(dashboard)
		} catch (error) {
			next(error)
		}
	}
}
