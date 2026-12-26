import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { TicketCatalogService } from '../../../Contexts/Ticket/Catalog/application/TicketCatalogService'

export class TicketCatalogRoutingRuleGetAllController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const areaId = typeof req.query?.areaId === 'string' ? req.query.areaId : undefined
			const templateId = typeof req.query?.templateId === 'string' ? req.query.templateId : undefined
			const includeInactive = String(req.query?.includeInactive ?? 'true').toLowerCase() !== 'false'
			const data = await this.ticketCatalogService.listRoutingRules({ areaId, templateId, includeInactive })
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogRoutingRulePostController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketCatalogService.createRoutingRule(req.body)
			res.status(httpStatus[201].statusCode).json({
				message: 'Regla de enrutamiento creada exitosamente.',
				data
			})
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogRoutingRulePatchController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id ?? '')
			const data = await this.ticketCatalogService.updateRoutingRule(id, req.body)
			res.status(httpStatus[200].statusCode).json({
				message: 'Regla de enrutamiento actualizada exitosamente.',
				data
			})
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogRoutingRuleDeleteController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const id = String(req.params.id ?? '')
			await this.ticketCatalogService.deleteRoutingRule(id)
			res.status(httpStatus[200].statusCode).json({
				message: 'Regla de enrutamiento eliminada exitosamente.'
			})
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogRoutingPreviewController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService

	constructor({ ticketCatalogService }: { ticketCatalogService: TicketCatalogService }) {
		this.ticketCatalogService = ticketCatalogService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const templateId = String(req.body?.templateId ?? '')
			const locationId = typeof req.body?.locationId === 'string' ? req.body.locationId : null
			const data = await this.ticketCatalogService.previewRouting({ templateId, locationId })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
