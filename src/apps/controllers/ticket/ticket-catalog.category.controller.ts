import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { TicketCategoryManager } from '../../../Contexts/Ticket/Catalog/application/TicketCategoryManager'

export class TicketCatalogCategoryPostController implements Controller {
	private readonly ticketCategoryManager: TicketCategoryManager

	constructor({ ticketCategoryManager }: { ticketCategoryManager: TicketCategoryManager }) {
		this.ticketCategoryManager = ticketCategoryManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketCategoryManager.create(req.body)
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogCategoryPatchController implements Controller {
	private readonly ticketCategoryManager: TicketCategoryManager

	constructor({ ticketCategoryManager }: { ticketCategoryManager: TicketCategoryManager }) {
		this.ticketCategoryManager = ticketCategoryManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketCategoryManager.update(String(req.params.id), req.body)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogCategoryDeleteController implements Controller {
	private readonly ticketCategoryManager: TicketCategoryManager

	constructor({ ticketCategoryManager }: { ticketCategoryManager: TicketCategoryManager }) {
		this.ticketCategoryManager = ticketCategoryManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			await this.ticketCategoryManager.remove(String(req.params.id))
			res.status(httpStatus[204].statusCode).send()
		} catch (error) {
			next(error)
		}
	}
}
