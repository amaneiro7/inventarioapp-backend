import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketAssigner } from '../../../Contexts/Ticket/Ticket/application/TicketAssigner'
import type { Controller } from '../controller'

export class TicketAssignController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketAssigner: TicketAssigner

	constructor({
		ticketContextResolver,
		ticketAssigner
	}: {
		ticketContextResolver: TicketContextResolver
		ticketAssigner: TicketAssigner
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketAssigner = ticketAssigner
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketAssigner.run(actor, String(req.params.id), {
				assignedToUserId: req.body?.assignedToUserId ?? null,
				assignedUnidadId: req.body?.assignedUnidadId,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
