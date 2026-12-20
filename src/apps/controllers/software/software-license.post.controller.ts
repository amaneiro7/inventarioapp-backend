import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareLicenseCreator } from '../../../Contexts/Software/SoftwareLicense/application/SoftwareLicenseCreator'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class SoftwareLicensePostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const creator: SoftwareLicenseCreator = container.resolve(SoftwareDependencies.LicenseCreator)
			await creator.run(req.body)
			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.SOFTWARE_LICENSE_CREATED
			})
		} catch (error) {
			next(error)
		}
	}
}
