import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type ManualDownloader } from '../../../Contexts/KnowledgeBase/Manual/application/ManualDownloader'
import { container } from '../../di/container'
import { KnowledgeBaseDependencies } from '../../di/knowledge-base/knowledge-base.di'

export class ManualDownloadController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id)
			const downloader: ManualDownloader = container.resolve(KnowledgeBaseDependencies.ManualDownloader)
			const { absolutePath, originalFileName, mimeType } = await downloader.run({ id })

			res.setHeader('Content-Type', mimeType)
			res.setHeader('X-Content-Type-Options', 'nosniff')
			res.download(absolutePath, originalFileName, err => {
				if (err && !res.headersSent) {
					next(err)
				}
			})
		} catch (error) {
			next(error)
		}
	}
}
