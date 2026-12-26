import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketFinderAll } from '../../../Contexts/Ticket/Ticket/application/TicketFinderAll'
import type { Controller } from '../controller'

export class TicketGetAllController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketFinderAll: TicketFinderAll

	constructor({
		ticketContextResolver,
		ticketFinderAll
	}: {
		ticketContextResolver: TicketContextResolver
		ticketFinderAll: TicketFinderAll
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketFinderAll = ticketFinderAll
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const q = req.query as Record<string, string | undefined>
			const result = await this.ticketFinderAll.run(actor, {
				view: q.view,
				status: q.status,
				areaId: q.areaId,
				categoryId: q.categoryId,
				priority: q.priority,
				slaStatus: q.slaStatus,
				assignedUnidadId: q.assignedUnidadId,
				assignedToUserId: q.assignedToUserId,
				search: q.search,
				page: q.page ? Number(q.page) : undefined,
				pageSize: q.pageSize ? Number(q.pageSize) : undefined
			})
			res.status(httpStatus[200].statusCode).json(result)
		} catch (error) {
			next(error)
		}
	}
}
