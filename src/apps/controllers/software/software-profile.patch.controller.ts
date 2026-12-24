import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareProfileUpdater } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileUpdater'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class SoftwareProfilePatchController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const updater: SoftwareProfileUpdater = container.resolve(SoftwareDependencies.ProfileUpdater)
			await updater.run({
				id: String(req.params.id),
				params: req.body
			})
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.SOFTWARE_PROFILE_UPDATED
			})
		} catch (error) {
			next(error)
		}
	}
}
