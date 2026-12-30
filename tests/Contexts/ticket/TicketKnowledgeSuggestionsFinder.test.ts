import { TicketKnowledgeSuggestionsFinder } from '../../../src/Contexts/Ticket/Ticket/application/TicketKnowledgeSuggestionsFinder'
import { type TicketRepository } from '../../../src/Contexts/Ticket/Ticket/domain/repository/TicketRepository'

describe('TicketKnowledgeSuggestionsFinder', () => {
	it('should return empty suggestions when no ticketId or catalog filters are provided', async () => {
		const ticketRepository = { findById: jest.fn() } as unknown as TicketRepository
		const finder = new TicketKnowledgeSuggestionsFinder({ ticketRepository })

		const result = await finder.run({})

		expect(result).toEqual({ manuals: [], knownErrors: [] })
		expect(ticketRepository.findById).not.toHaveBeenCalled()
	})
})
