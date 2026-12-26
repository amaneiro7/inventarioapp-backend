import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketResolver } from '../../../Contexts/Ticket/Ticket/application/TicketResolver'
import type { Controller } from '../controller'

export class TicketResolveController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketResolver: TicketResolver

	constructor({
		ticketContextResolver,
		ticketResolver
	}: {
		ticketContextResolver: TicketContextResolver
		ticketResolver: TicketResolver
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketResolver = ticketResolver
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketResolver.resolve(actor, String(req.params.id), {
				resolutionSummary: req.body?.resolutionSummary,
				knownErrorId: req.body?.knownErrorId,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketReopenController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketResolver: TicketResolver

	constructor({
		ticketContextResolver,
		ticketResolver
	}: {
		ticketContextResolver: TicketContextResolver
		ticketResolver: TicketResolver
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketResolver = ticketResolver
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketResolver.reopen(actor, String(req.params.id), {
				reason: req.body?.reason,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCloseController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketResolver: TicketResolver

	constructor({
		ticketContextResolver,
		ticketResolver
	}: {
		ticketContextResolver: TicketContextResolver
		ticketResolver: TicketResolver
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketResolver = ticketResolver
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketResolver.close(actor, String(req.params.id), {
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCancelController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketResolver: TicketResolver

	constructor({
		ticketContextResolver,
		ticketResolver
	}: {
		ticketContextResolver: TicketContextResolver
		ticketResolver: TicketResolver
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketResolver = ticketResolver
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketResolver.cancel(actor, String(req.params.id), {
				reason: req.body?.reason,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
