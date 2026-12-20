import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareAssignmentFinderAll } from '../../../Contexts/Software/SoftwareAssignment/application/SoftwareAssignmentFinderAll'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'

export class SoftwareAssignmentGetAllController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const finderAll: SoftwareAssignmentFinderAll = container.resolve(SoftwareDependencies.AssignmentFinderAll)
			const data = await finderAll.run(req.criteria!)
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
