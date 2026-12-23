import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { container } from '../../di/container'
import { SharedDependencies } from '../../di/shared.di'
import { type HealthCheckService } from '../../../Contexts/Shared/application/HealthCheckService'

/**
 * Controller for reporting system dependency health (`/health` and `/api/v1/health`).
 */
export class HealthGetController implements Controller {
	async run(_req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const healthService: HealthCheckService = container.resolve(SharedDependencies.HealthCheckService)
			const { httpStatus, report } = await healthService.run()
			res.status(httpStatus).json(report)
		} catch (error) {
			next(error)
		}
	}
}
