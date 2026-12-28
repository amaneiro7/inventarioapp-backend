import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type DeviceSoftwareComplianceChecker } from '../../../Contexts/Software/SoftwareProfile/application/DeviceSoftwareComplianceChecker'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'

export class DeviceSoftwareComplianceGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const checker: DeviceSoftwareComplianceChecker = container.resolve(
				SoftwareDependencies.DeviceComplianceChecker
			)
			const report = await checker.run({ deviceId: String(req.params.deviceId) })
			res.status(httpStatus[200].statusCode).json(report)
		} catch (error) {
			next(error)
		}
	}
}
