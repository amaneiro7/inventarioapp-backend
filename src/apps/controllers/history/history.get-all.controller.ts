import type { Request, Response, NextFunction } from 'express'
import { type Controller } from '../controller'
import { type HistoryFinderAll } from '../../../Contexts/History/application/HistoryFinderAll'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'

import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { HistoryDependencies } from '../../di/history/history.di'

/**
 * Controller for retrieving all History entries.
 */
export class HistoryGetAllController implements Controller {
	/**
	 * Handles the request to get all History entries.
	 * @param {Request} req - The Express request object, containing criteria in `req.criteria`.
	 * @param {Response} res - The Express response object.
	 * @param {NextFunction} next - The Express next middleware function.
	 * @returns {Promise<void>} A promise that resolves when the response is sent or an error is passed to the next middleware.
	 */
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const getAll: HistoryFinderAll = container.resolve(HistoryDependencies.FinderAll)
			const user = req.user as JwtPayloadUser | undefined
			const data = await getAll.run(req.criteria!, user)
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
