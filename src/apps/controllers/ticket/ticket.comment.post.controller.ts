import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketCommentCreator } from '../../../Contexts/Ticket/Ticket/application/TicketCommentCreator'
import type { Controller } from '../controller'

export class TicketCommentPostController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketCommentCreator: TicketCommentCreator

	constructor({
		ticketContextResolver,
		ticketCommentCreator
	}: {
		ticketContextResolver: TicketContextResolver
		ticketCommentCreator: TicketCommentCreator
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketCommentCreator = ticketCommentCreator
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketCommentCreator.run(actor, String(req.params.id), {
				body: req.body?.body,
				isInternal: req.body?.isInternal
			})
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
