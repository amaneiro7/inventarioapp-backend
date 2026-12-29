import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { TicketSlaAndAutoCloseJob } from '../../../Contexts/Ticket/Ticket/application/TicketSlaAndAutoCloseJob'
import type { Controller } from '../controller'

export class TicketRunSlaJobPostController implements Controller {
	private readonly ticketSlaAndAutoCloseJob: TicketSlaAndAutoCloseJob

	constructor({ ticketSlaAndAutoCloseJob }: { ticketSlaAndAutoCloseJob: TicketSlaAndAutoCloseJob }) {
		this.ticketSlaAndAutoCloseJob = ticketSlaAndAutoCloseJob
	}

	async run(_req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketSlaAndAutoCloseJob.runOnce()
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
