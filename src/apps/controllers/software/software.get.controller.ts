import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareFinder } from '../../../Contexts/Software/Software/application/SoftwareFinder'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'

export class SoftwareGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const finder: SoftwareFinder = container.resolve(SoftwareDependencies.Finder)
			const data = await finder.run({ id })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
