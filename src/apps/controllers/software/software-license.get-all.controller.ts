import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareLicenseFinderAll } from '../../../Contexts/Software/SoftwareLicense/application/SoftwareLicenseFinderAll'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'

export class SoftwareLicenseGetAllController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const finderAll: SoftwareLicenseFinderAll = container.resolve(SoftwareDependencies.LicenseFinderAll)
			const data = await finderAll.run(req.criteria!)
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
