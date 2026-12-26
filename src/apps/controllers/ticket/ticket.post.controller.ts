import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketCreator } from '../../../Contexts/Ticket/Ticket/application/TicketCreator'
import type { Controller } from '../controller'

export class TicketPostController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketCreator: TicketCreator

	constructor({
		ticketContextResolver,
		ticketCreator
	}: {
		ticketContextResolver: TicketContextResolver
		ticketCreator: TicketCreator
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketCreator = ticketCreator
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketCreator.run(actor, req.body)
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
