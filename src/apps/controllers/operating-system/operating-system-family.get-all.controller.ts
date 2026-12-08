import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { OperatingSystemFamilyFinderAll } from '../../../Contexts/Features/OperatingSystem/OperatingSystemFamily/application/OperatingSystemFinderAll'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { OperatingSystemFamilyDependencies } from '../../di/operating-system/operating-system-family.di'

/**
 * Controller for retrieving all OperatingSystemFamily entries.
 */
export class OperatingSystemFamilyGetAllController implements Controller {
	/**
	 * Handles the request to get all OperatingSystemFamily entries.
	 * @param {Request} req - The Express request object, containing criteria in `req.criteria`.
	 * @param {Response} res - The Express response object.
	 * @param {NextFunction} next - The Express next middleware function.
	 * @returns {Promise<void>} A promise that resolves when the response is sent or an error is passed to the next middleware.
	 */
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const getAll: OperatingSystemFamilyFinderAll = container.resolve(
				OperatingSystemFamilyDependencies.FinderAll
			)
			const data = await getAll.run(req.criteria!)
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
