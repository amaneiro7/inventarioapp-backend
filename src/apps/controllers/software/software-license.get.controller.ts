import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareLicenseFinder } from '../../../Contexts/Software/SoftwareLicense/application/SoftwareLicenseFinder'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'

export class SoftwareLicenseGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const finder: SoftwareLicenseFinder = container.resolve(SoftwareDependencies.LicenseFinder)
			const data = await finder.run({ id })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
