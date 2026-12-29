import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { TicketRoutingRuleManager } from '../../../Contexts/Ticket/Catalog/application/TicketRoutingRuleManager'

export class TicketCatalogRoutingRuleGetAllController implements Controller {
	private readonly ticketRoutingRuleManager: TicketRoutingRuleManager

	constructor({ ticketRoutingRuleManager }: { ticketRoutingRuleManager: TicketRoutingRuleManager }) {
		this.ticketRoutingRuleManager = ticketRoutingRuleManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const areaId = typeof req.query.areaId === 'string' ? req.query.areaId : undefined
			const templateId = typeof req.query.templateId === 'string' ? req.query.templateId : undefined
			const includeInactive = req.query.includeInactive === 'true'
			const data = await this.ticketRoutingRuleManager.list({ areaId, templateId, includeInactive })
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogRoutingRulePostController implements Controller {
	private readonly ticketRoutingRuleManager: TicketRoutingRuleManager

	constructor({ ticketRoutingRuleManager }: { ticketRoutingRuleManager: TicketRoutingRuleManager }) {
		this.ticketRoutingRuleManager = ticketRoutingRuleManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketRoutingRuleManager.create(req.body)
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogRoutingRulePatchController implements Controller {
	private readonly ticketRoutingRuleManager: TicketRoutingRuleManager

	constructor({ ticketRoutingRuleManager }: { ticketRoutingRuleManager: TicketRoutingRuleManager }) {
		this.ticketRoutingRuleManager = ticketRoutingRuleManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketRoutingRuleManager.update(String(req.params.id), req.body)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogRoutingRuleDeleteController implements Controller {
	private readonly ticketRoutingRuleManager: TicketRoutingRuleManager

	constructor({ ticketRoutingRuleManager }: { ticketRoutingRuleManager: TicketRoutingRuleManager }) {
		this.ticketRoutingRuleManager = ticketRoutingRuleManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			await this.ticketRoutingRuleManager.remove(String(req.params.id))
			res.status(httpStatus[204].statusCode).send()
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCatalogRoutingPreviewController implements Controller {
	private readonly ticketRoutingRuleManager: TicketRoutingRuleManager

	constructor({ ticketRoutingRuleManager }: { ticketRoutingRuleManager: TicketRoutingRuleManager }) {
		this.ticketRoutingRuleManager = ticketRoutingRuleManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketRoutingRuleManager.preview({
				templateId: String(req.body?.templateId ?? ''),
				locationId: req.body?.locationId ? String(req.body.locationId) : null
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
