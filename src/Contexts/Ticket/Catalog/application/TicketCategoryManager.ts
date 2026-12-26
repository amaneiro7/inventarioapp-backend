import type { EventBus } from '../../../Shared/domain/event/EventBus'
import { TicketCategory } from '../domain/entity/TicketCategory'
import type {
	CreateTicketCategoryParams,
	TicketCategoryDto,
	UpdateTicketCategoryParams
} from '../domain/entity/TicketCatalog.dto'
import { TicketCategoryDoesNotExistError } from '../domain/errors/TicketCatalogErrors'
import type { TicketCatalogRepository } from '../domain/repository/TicketCatalogRepository'

export class TicketCategoryManager {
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

	async create(params: CreateTicketCategoryParams): Promise<TicketCategoryDto> {
		const category = TicketCategory.create(params)
		const created = await this.ticketCatalogRepository.createCategory(category.toPrimitives())
		await this.eventBus?.publish(category.pullDomainEvents()).catch(() => undefined)
		return created
	}

	async update(id: string, params: UpdateTicketCategoryParams): Promise<TicketCategoryDto> {
		return this.ticketCatalogRepository.updateCategory(id, params)
	}

	async remove(id: string): Promise<void> {
		const deleted = await this.ticketCatalogRepository.deleteCategory(id)
		if (!deleted) {
			throw new TicketCategoryDoesNotExistError(id)
		}
	}
}
