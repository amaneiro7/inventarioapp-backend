import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { ImportAliasManager } from '../../../Contexts/Import/application/ImportAliasManager'

export class ImportAliasesUpsertController implements Controller {
	private readonly importAliasManager: ImportAliasManager

	constructor({ importAliasManager }: { importAliasManager: ImportAliasManager }) {
		this.importAliasManager = importAliasManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser | undefined
			const aliases = Array.isArray(req.body?.aliases) ? req.body.aliases : []
			const data = await this.importAliasManager.upsertMany(aliases, user?.sub ?? null)
			res.status(httpStatus[200].statusCode).json({
				message: 'Alias de importación guardados exitosamente.',
				data
			})
		} catch (error) {
			next(error)
		}
	}
}
