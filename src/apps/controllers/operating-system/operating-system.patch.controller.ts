import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type OperatingSystemUpdater } from '../../../Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemUpdater'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { OperatingSystemDependencies } from '../../di/operating-system/operating-system.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

/**
 * Controller for updating an existing OperatingSystem version entry.
 */
export class OperatingSystemPatchController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const updater: OperatingSystemUpdater = container.resolve(OperatingSystemDependencies.Updater)
			await updater.run({ id, params: req.body })
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.OPERATING_SYSTEM_UPDATED
			})
		} catch (error) {
			next(error)
		}
	}
}
