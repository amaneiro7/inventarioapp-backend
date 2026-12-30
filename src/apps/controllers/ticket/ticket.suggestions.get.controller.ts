import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { TicketKnowledgeSuggestionsFinder } from '../../../Contexts/Ticket/Ticket/application/TicketKnowledgeSuggestionsFinder'
import type { Controller } from '../controller'

export class TicketSuggestionsGetController implements Controller {
	private readonly ticketKnowledgeSuggestionsFinder: TicketKnowledgeSuggestionsFinder

	constructor({
		ticketKnowledgeSuggestionsFinder
	}: {
		ticketKnowledgeSuggestionsFinder: TicketKnowledgeSuggestionsFinder
	}) {
		this.ticketKnowledgeSuggestionsFinder = ticketKnowledgeSuggestionsFinder
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const ticketId = req.params.id ? String(req.params.id) : undefined
			const softwareId = typeof req.query.softwareId === 'string' ? req.query.softwareId : undefined
			const modelId = typeof req.query.modelId === 'string' ? req.query.modelId : undefined
			const categoryId = typeof req.query.categoryId === 'string' ? req.query.categoryId : undefined
			const operatingSystemFamilyId =
				typeof req.query.operatingSystemFamilyId === 'string' ? req.query.operatingSystemFamilyId : undefined

			const suggestions = await this.ticketKnowledgeSuggestionsFinder.run({
				ticketId,
				softwareId,
				modelId,
				categoryId,
				operatingSystemFamilyId
			})

			res.status(httpStatus[200].statusCode).json(suggestions)
		} catch (error) {
			next(error)
		}
	}
}
