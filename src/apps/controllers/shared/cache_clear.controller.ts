import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { type CacheClearer } from '../../../Contexts/Shared/application/CacheClearer'

export class CacheClearController implements Controller {
	private readonly cacheClearer: CacheClearer

	constructor({ cacheClearer }: { cacheClearer: CacheClearer }) {
		this.cacheClearer = cacheClearer
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		const { pattern, patterns } = (req.body ?? {}) as { pattern?: string; patterns?: string[] }

		try {
			const target = Array.isArray(patterns) && patterns.length > 0 ? patterns : pattern
			await this.cacheClearer.run(target)
			res.status(httpStatus[200].statusCode).send({ message: 'Caché eliminado correctamente' })
		} catch (error) {
			next(error)
		}
	}
}
