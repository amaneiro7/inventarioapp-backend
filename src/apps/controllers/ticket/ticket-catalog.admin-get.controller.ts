import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { TicketAdminCatalogFinder } from '../../../Contexts/Ticket/Catalog/application/TicketAdminCatalogFinder'

export class TicketCatalogAdminGetController implements Controller {
	private readonly ticketAdminCatalogFinder: TicketAdminCatalogFinder

	constructor({ ticketAdminCatalogFinder }: { ticketAdminCatalogFinder: TicketAdminCatalogFinder }) {
		this.ticketAdminCatalogFinder = ticketAdminCatalogFinder
	}

	async run(_req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketAdminCatalogFinder.run()
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
