import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type SoftwareUnassigner } from '../../../Contexts/Software/SoftwareAssignment/application/SoftwareUnassigner'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class SoftwareAssignmentUnassignController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const user = req.user as JwtPayloadUser | undefined
			const unassigner: SoftwareUnassigner = container.resolve(SoftwareDependencies.Unassigner)
			await unassigner.run({ id, status: req.body?.status, notes: req.body?.notes, user })
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.SOFTWARE_UNASSIGNED
			})
		} catch (error) {
			next(error)
		}
	}
}
