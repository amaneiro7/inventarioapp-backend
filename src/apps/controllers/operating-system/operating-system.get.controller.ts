import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type OperatingSystemFinder } from '../../../Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemFinder'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { OperatingSystemDependencies } from '../../di/operating-system/operating-system.di'

/**
 * Controller for retrieving a single OperatingSystem version entry.
 */
export class OperatingSystemGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const finder: OperatingSystemFinder = container.resolve(OperatingSystemDependencies.Finder)
			const data = await finder.run({ id })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
