import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketFinder } from '../../../Contexts/Ticket/Ticket/application/TicketFinder'
import type { Controller } from '../controller'

export class TicketGetController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketFinder: TicketFinder

	constructor({
		ticketContextResolver,
		ticketFinder
	}: {
		ticketContextResolver: TicketContextResolver
		ticketFinder: TicketFinder
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketFinder = ticketFinder
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketFinder.run(actor, String(req.params.id))
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
