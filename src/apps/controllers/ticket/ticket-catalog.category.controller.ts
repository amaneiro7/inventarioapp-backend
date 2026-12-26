import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { TicketCatalogService } from '../../../Contexts/Ticket/Catalog/application/TicketCatalogService'

export class TicketCatalogCategoryPostController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketCatalogService.createCategory(req.body)
			res.status(httpStatus[201].statusCode).json({ message: 'Categoría de tickets creada exitosamente.', data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogCategoryPatchController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id ?? '')
			const data = await this.ticketCatalogService.updateCategory(id, req.body)
			res.status(httpStatus[200].statusCode).json({
				message: 'Categoría de tickets actualizada exitosamente.',
				data
			})
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogCategoryDeleteController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id ?? '')
			await this.ticketCatalogService.deleteCategory(id)
			res.status(httpStatus[200].statusCode).json({ message: 'Categoría de tickets eliminada exitosamente.' })
		} catch (error) {
			next(error)
		}
	}
}
