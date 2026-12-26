import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketDashboardFinder } from '../../../Contexts/Ticket/Ticket/application/TicketDashboardFinder'
import type { Controller } from '../controller'

export class TicketDashboardGetController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketDashboardFinder: TicketDashboardFinder

	constructor({
		ticketContextResolver,
		ticketDashboardFinder
	}: {
		ticketContextResolver: TicketContextResolver
		ticketDashboardFinder: TicketDashboardFinder
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketDashboardFinder = ticketDashboardFinder
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const q = req.query as Record<string, string | undefined>
			const data = await this.ticketDashboardFinder.run(actor, {
				from: q.from,
				to: q.to,
				areaId: q.areaId,
				assignedUnidadId: q.assignedUnidadId
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
