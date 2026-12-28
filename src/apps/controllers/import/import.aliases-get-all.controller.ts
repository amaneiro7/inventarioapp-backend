import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { ImportAliasManager } from '../../../Contexts/Import/application/ImportAliasManager'

export class ImportAliasesGetAllController implements Controller {
	private readonly importAliasManager: ImportAliasManager

	constructor({ importAliasManager }: { importAliasManager: ImportAliasManager }) {
		this.importAliasManager = importAliasManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const entityType = typeof req.query?.entityType === 'string' ? req.query.entityType : undefined
			const data = await this.importAliasManager.list(entityType)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
