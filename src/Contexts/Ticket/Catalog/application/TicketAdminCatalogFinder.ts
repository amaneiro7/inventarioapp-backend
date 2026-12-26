import type { TicketCatalogAreaTree, TicketRoutingRuleDto } from '../domain/entity/TicketCatalog.dto'
import type { TicketCatalogRepository } from '../domain/repository/TicketCatalogRepository'

export class TicketAdminCatalogFinder {
	private readonly ticketCatalogRepository: TicketCatalogRepository

	constructor({ ticketCatalogRepository }: { ticketCatalogRepository: TicketCatalogRepository }) {
		this.ticketCatalogRepository = ticketCatalogRepository
	}

	async run(): Promise<{
		areas: TicketCatalogAreaTree[]
		routingRules: TicketRoutingRuleDto[]
	}> {
		const [areas, routingRules] = await Promise.all([
			this.ticketCatalogRepository.findCatalogTree({ includeInactive: true }),
			this.ticketCatalogRepository.listRoutingRules({ includeInactive: true })
		])
		return { areas, routingRules }
	}
}
