import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { TicketTemplateManager } from '../../../Contexts/Ticket/Catalog/application/TicketTemplateManager'

export class TicketCatalogTemplatePostController implements Controller {
	private readonly ticketTemplateManager: TicketTemplateManager

	constructor({ ticketTemplateManager }: { ticketTemplateManager: TicketTemplateManager }) {
		this.ticketTemplateManager = ticketTemplateManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketTemplateManager.create(req.body)
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogTemplatePatchController implements Controller {
	private readonly ticketTemplateManager: TicketTemplateManager

	constructor({ ticketTemplateManager }: { ticketTemplateManager: TicketTemplateManager }) {
		this.ticketTemplateManager = ticketTemplateManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketTemplateManager.update(String(req.params.id), req.body)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogTemplateDeleteController implements Controller {
	private readonly ticketTemplateManager: TicketTemplateManager

	constructor({ ticketTemplateManager }: { ticketTemplateManager: TicketTemplateManager }) {
		this.ticketTemplateManager = ticketTemplateManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			await this.ticketTemplateManager.remove(String(req.params.id))
			res.status(httpStatus[204].statusCode).send()
		} catch (error) {
			next(error)
		}
	}
}
