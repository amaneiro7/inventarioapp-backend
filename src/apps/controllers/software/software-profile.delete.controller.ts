import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareProfileRemover } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileRemover'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class SoftwareProfileDeleteController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const remover: SoftwareProfileRemover = container.resolve(SoftwareDependencies.ProfileRemover)
			await remover.run({ id: String(req.params.id) })
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.SOFTWARE_PROFILE_DELETED
			})
		} catch (error) {
			next(error)
		}
	}
}
