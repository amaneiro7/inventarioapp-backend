import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type SoftwareProfileApplier } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileApplier'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class SoftwareProfileApplyController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser | undefined
			const applier: SoftwareProfileApplier = container.resolve(SoftwareDependencies.ProfileApplier)
			const result = await applier.run({
				deviceId: String(req.params.deviceId),
				profileIds: req.body?.profileIds,
				onlyRequired: req.body?.onlyRequired ?? false,
				user
			})
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.SOFTWARE_PROFILE_APPLIED,
				...result
			})
		} catch (error) {
			next(error)
		}
	}
}
