import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketRedirector } from '../../../Contexts/Ticket/Ticket/application/TicketRedirector'
import type { Controller } from '../controller'

export class TicketRedirectController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketRedirector: TicketRedirector

	constructor({
		ticketContextResolver,
		ticketRedirector
	}: {
		ticketContextResolver: TicketContextResolver
		ticketRedirector: TicketRedirector
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketRedirector = ticketRedirector
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketRedirector.redirect(actor, String(req.params.id), req.body)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCancelAndCloneController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketRedirector: TicketRedirector

	constructor({
		ticketContextResolver,
		ticketRedirector
	}: {
		ticketContextResolver: TicketContextResolver
		ticketRedirector: TicketRedirector
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketRedirector = ticketRedirector
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketRedirector.cancelAndClone(actor, String(req.params.id), req.body)
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
