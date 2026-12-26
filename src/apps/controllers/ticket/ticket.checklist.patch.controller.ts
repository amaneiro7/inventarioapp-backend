import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketChecklistManager } from '../../../Contexts/Ticket/Ticket/application/TicketChecklistManager'
import type { Controller } from '../controller'

export class TicketChecklistToggleController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketChecklistManager: TicketChecklistManager

	constructor({
		ticketContextResolver,
		ticketChecklistManager
	}: {
		ticketContextResolver: TicketContextResolver
		ticketChecklistManager: TicketChecklistManager
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketChecklistManager = ticketChecklistManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketChecklistManager.toggle(
				actor,
				String(req.params.id),
				String(req.params.itemId),
				Boolean(req.body?.isCompleted)
			)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
