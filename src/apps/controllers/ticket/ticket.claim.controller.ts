import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketClaimer } from '../../../Contexts/Ticket/Ticket/application/TicketClaimer'
import type { Controller } from '../controller'

export class TicketClaimController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketClaimer: TicketClaimer

	constructor({
		ticketContextResolver,
		ticketClaimer
	}: {
		ticketContextResolver: TicketContextResolver
		ticketClaimer: TicketClaimer
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketClaimer = ticketClaimer
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketClaimer.run(actor, String(req.params.id), req.body?.version)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
