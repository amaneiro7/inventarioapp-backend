import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type SoftwareAssignmentFinder } from '../../../Contexts/Software/SoftwareAssignment/application/SoftwareAssignmentFinder'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'

export class SoftwareAssignmentGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const finder: SoftwareAssignmentFinder = container.resolve(SoftwareDependencies.AssignmentFinder)
			const data = await finder.run({ id })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
