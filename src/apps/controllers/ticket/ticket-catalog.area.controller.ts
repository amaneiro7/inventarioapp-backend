import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { TicketCatalogService } from '../../../Contexts/Ticket/Catalog/application/TicketCatalogService'

export class TicketCatalogAreaPostController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketCatalogService.createArea(req.body)
			res.status(httpStatus[201].statusCode).json({ message: 'Área de tickets creada exitosamente.', data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogAreaPatchController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id ?? '')
			const data = await this.ticketCatalogService.updateArea(id, req.body)
			res.status(httpStatus[200].statusCode).json({ message: 'Área de tickets actualizada exitosamente.', data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogAreaDeleteController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id ?? '')
			await this.ticketCatalogService.deleteArea(id)
			res.status(httpStatus[200].statusCode).json({ message: 'Área de tickets eliminada exitosamente.' })
		} catch (error) {
			next(error)
		}
	}
}
