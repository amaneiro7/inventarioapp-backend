import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type SoftwareAssigner } from '../../../Contexts/Software/SoftwareAssignment/application/SoftwareAssigner'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class SoftwareAssignmentPostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser | undefined
			const assigner: SoftwareAssigner = container.resolve(SoftwareDependencies.Assigner)
			await assigner.run({ params: req.body, user })
			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.SOFTWARE_ASSIGNED
			})
		} catch (error) {
			next(error)
		}
	}
}
