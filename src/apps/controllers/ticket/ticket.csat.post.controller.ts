import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketCsatSubmitter } from '../../../Contexts/Ticket/Ticket/application/TicketCsatSubmitter'
import type { Controller } from '../controller'

export class TicketCsatPostController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketCsatSubmitter: TicketCsatSubmitter

	constructor({
		ticketContextResolver,
		ticketCsatSubmitter
	}: {
		ticketContextResolver: TicketContextResolver
		ticketCsatSubmitter: TicketCsatSubmitter
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketCsatSubmitter = ticketCsatSubmitter
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketCsatSubmitter.run(actor, String(req.params.id), {
				rating: Number(req.body?.rating),
				comment: req.body?.comment
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
