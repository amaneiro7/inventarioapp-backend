import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareFinderAll } from '../../../Contexts/Software/Software/application/SoftwareFinderAll'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'

export class SoftwareGetAllController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const finderAll: SoftwareFinderAll = container.resolve(SoftwareDependencies.FinderAll)
			const data = await finderAll.run(req.criteria!)
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
