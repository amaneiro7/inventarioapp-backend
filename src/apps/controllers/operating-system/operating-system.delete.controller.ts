import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type OperatingSystemRemover } from '../../../Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemRemover'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { OperatingSystemDependencies } from '../../di/operating-system/operating-system.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

/**
 * Controller for deleting an OperatingSystem version entry.
 */
export class OperatingSystemDeleteController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const remover: OperatingSystemRemover = container.resolve(OperatingSystemDependencies.Remover)
			await remover.run({ id })
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.OPERATING_SYSTEM_DELETED
			})
		} catch (error) {
			next(error)
		}
	}
}
