import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { TicketCatalogService } from '../../../Contexts/Ticket/Catalog/application/TicketCatalogService'

export class TicketCatalogAdminGetController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(_req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketCatalogService.getAdminCatalog()
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
