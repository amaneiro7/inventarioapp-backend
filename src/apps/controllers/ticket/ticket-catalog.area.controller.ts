import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { TicketAreaManager } from '../../../Contexts/Ticket/Catalog/application/TicketAreaManager'

export class TicketCatalogAreaPostController implements Controller {
	private readonly ticketAreaManager: TicketAreaManager

	constructor({ ticketAreaManager }: { ticketAreaManager: TicketAreaManager }) {
		this.ticketAreaManager = ticketAreaManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketAreaManager.create(req.body)
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogAreaPatchController implements Controller {
	private readonly ticketAreaManager: TicketAreaManager

	constructor({ ticketAreaManager }: { ticketAreaManager: TicketAreaManager }) {
		this.ticketAreaManager = ticketAreaManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketAreaManager.update(String(req.params.id), req.body)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogAreaDeleteController implements Controller {
	private readonly ticketAreaManager: TicketAreaManager

	constructor({ ticketAreaManager }: { ticketAreaManager: TicketAreaManager }) {
		this.ticketAreaManager = ticketAreaManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			await this.ticketAreaManager.remove(String(req.params.id))
			res.status(httpStatus[204].statusCode).send()
		} catch (error) {
			next(error)
		}
	}
}
