import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareLicenseUpdater } from '../../../Contexts/Software/SoftwareLicense/application/SoftwareLicenseUpdater'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class SoftwareLicensePatchController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const updater: SoftwareLicenseUpdater = container.resolve(SoftwareDependencies.LicenseUpdater)
			await updater.run({ id, params: req.body })
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.SOFTWARE_LICENSE_UPDATED
			})
		} catch (error) {
			next(error)
		}
	}
}
