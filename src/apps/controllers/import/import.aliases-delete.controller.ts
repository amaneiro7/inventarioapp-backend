import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { ApiError } from '../../../Contexts/Shared/domain/errors/ApiError'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { ImportAliasManager } from '../../../Contexts/Import/application/ImportAliasManager'

export class ImportAliasesDeleteController implements Controller {
	private readonly importAliasManager: ImportAliasManager

	constructor({ importAliasManager }: { importAliasManager: ImportAliasManager }) {
		this.importAliasManager = importAliasManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id ?? '')
			const deleted = await this.importAliasManager.remove(id)
			if (!deleted) {
				throw new ApiError(httpStatus[404].statusCode, `El alias con id <${id}> no existe.`)
			}
			res.status(httpStatus[200].statusCode).json({
				message: 'Alias de importación eliminado exitosamente.'
			})
		} catch (error) {
			next(error)
		}
	}
}
