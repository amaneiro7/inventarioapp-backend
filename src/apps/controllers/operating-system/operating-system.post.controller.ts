import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type OperatingSystemCreator } from '../../../Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemCreator'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { OperatingSystemDependencies } from '../../di/operating-system/operating-system.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

/**
 * Controller for creating a new OperatingSystem version entry.
 */
export class OperatingSystemPostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const creator: OperatingSystemCreator = container.resolve(OperatingSystemDependencies.Creator)
			await creator.run(req.body)
			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.OPERATING_SYSTEM_CREATED
			})
		} catch (error) {
			next(error)
		}
	}
}
