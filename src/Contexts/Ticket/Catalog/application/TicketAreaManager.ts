import type { EventBus } from '../../../Shared/domain/event/EventBus'
import { TicketArea } from '../domain/entity/TicketArea'
import type { CreateTicketAreaParams, TicketAreaDto, UpdateTicketAreaParams } from '../domain/entity/TicketCatalog.dto'
import { TicketAreaDoesNotExistError } from '../domain/errors/TicketCatalogErrors'
import type { TicketCatalogRepository } from '../domain/repository/TicketCatalogRepository'

export class TicketAreaManager {
	private readonly ticketCatalogRepository: TicketCatalogRepository
	private readonly eventBus?: EventBus

	constructor({
		ticketCatalogRepository,
		eventBus
	}: {
		ticketCatalogRepository: TicketCatalogRepository
		eventBus?: EventBus
	}) {
		this.ticketCatalogRepository = ticketCatalogRepository
		this.eventBus = eventBus
	}

	async create(params: CreateTicketAreaParams): Promise<TicketAreaDto> {
		const area = TicketArea.create(params)
		const created = await this.ticketCatalogRepository.createArea(area.toPrimitives())
		await this.eventBus?.publish(area.pullDomainEvents()).catch(() => undefined)
		return created
	}

	async update(id: string, params: UpdateTicketAreaParams): Promise<TicketAreaDto> {
		return this.ticketCatalogRepository.updateArea(id, params)
	}

	async remove(id: string): Promise<void> {
		const deleted = await this.ticketCatalogRepository.deleteArea(id)
		if (!deleted) {
			throw new TicketAreaDoesNotExistError(id)
		}
	}
}
