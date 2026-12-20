import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareLicenseRemover } from '../../../Contexts/Software/SoftwareLicense/application/SoftwareLicenseRemover'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class SoftwareLicenseDeleteController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const remover: SoftwareLicenseRemover = container.resolve(SoftwareDependencies.LicenseRemover)
			await remover.run({ id })
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.SOFTWARE_LICENSE_DELETED
			})
		} catch (error) {
			next(error)
		}
	}
}
