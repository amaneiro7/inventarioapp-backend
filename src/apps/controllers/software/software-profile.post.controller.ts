import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareProfileCreator } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileCreator'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class SoftwareProfilePostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const creator: SoftwareProfileCreator = container.resolve(SoftwareDependencies.ProfileCreator)
			const result = await creator.run(req.body)
			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.SOFTWARE_PROFILE_CREATED,
				id: result.id
			})
		} catch (error) {
			next(error)
		}
	}
}
