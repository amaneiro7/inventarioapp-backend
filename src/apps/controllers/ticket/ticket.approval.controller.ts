import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketApprover } from '../../../Contexts/Ticket/Ticket/application/TicketApprover'
import type { Controller } from '../controller'

export class TicketApproveController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketApprover: TicketApprover

	constructor({
		ticketContextResolver,
		ticketApprover
	}: {
		ticketContextResolver: TicketContextResolver
		ticketApprover: TicketApprover
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketApprover = ticketApprover
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketApprover.approve(actor, String(req.params.id), {
				comment: req.body?.comment,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketRejectController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketApprover: TicketApprover

	constructor({
		ticketContextResolver,
		ticketApprover
	}: {
		ticketContextResolver: TicketContextResolver
		ticketApprover: TicketApprover
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketApprover = ticketApprover
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketApprover.reject(actor, String(req.params.id), {
				comment: req.body?.comment,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
