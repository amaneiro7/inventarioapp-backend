import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketUpdater } from '../../../Contexts/Ticket/Ticket/application/TicketUpdater'
import type { Controller } from '../controller'

export class TicketPatchController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketUpdater: TicketUpdater

	constructor({
		ticketContextResolver,
		ticketUpdater
	}: {
		ticketContextResolver: TicketContextResolver
		ticketUpdater: TicketUpdater
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketUpdater = ticketUpdater
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketUpdater.run(actor, String(req.params.id), req.body)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
