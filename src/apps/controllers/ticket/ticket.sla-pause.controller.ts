import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketSlaPauser } from '../../../Contexts/Ticket/Ticket/application/TicketSlaPauser'
import type { Controller } from '../controller'

export class TicketPauseController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketSlaPauser: TicketSlaPauser

	constructor({
		ticketContextResolver,
		ticketSlaPauser
	}: {
		ticketContextResolver: TicketContextResolver
		ticketSlaPauser: TicketSlaPauser
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketSlaPauser = ticketSlaPauser
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketSlaPauser.pause(actor, String(req.params.id), {
				reason: req.body?.reason,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketResumeController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketSlaPauser: TicketSlaPauser

	constructor({
		ticketContextResolver,
		ticketSlaPauser
	}: {
		ticketContextResolver: TicketContextResolver
		ticketSlaPauser: TicketSlaPauser
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketSlaPauser = ticketSlaPauser
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketSlaPauser.resume(actor, String(req.params.id), {
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
