import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareProfileFinderAll } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileFinderAll'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'

export class SoftwareProfileGetAllController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const finderAll: SoftwareProfileFinderAll = container.resolve(SoftwareDependencies.ProfileFinderAll)
			const data = await finderAll.run(req.criteria!)
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
