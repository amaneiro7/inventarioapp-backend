import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareCreator } from '../../../Contexts/Software/Software/application/SoftwareCreator'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class SoftwarePostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const creator: SoftwareCreator = container.resolve(SoftwareDependencies.Creator)
			await creator.run(req.body)
			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.SOFTWARE_CREATED
			})
		} catch (error) {
			next(error)
		}
	}
}
