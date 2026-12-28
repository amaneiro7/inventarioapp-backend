import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareProfileFinder } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileFinder'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'

export class SoftwareProfileGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const finder: SoftwareProfileFinder = container.resolve(SoftwareDependencies.ProfileFinder)
			const data = await finder.run({ id: String(req.params.id) })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
