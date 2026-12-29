import type { EventBus } from '../../../Shared/domain/event/EventBus'
import { TicketTemplate } from '../domain/entity/TicketTemplate'
import type {
	CreateTicketTemplateParams,
	TicketTemplateDto,
	UpdateTicketTemplateParams
} from '../domain/entity/TicketCatalog.dto'
import { TicketTemplateDoesNotExistError } from '../domain/errors/TicketCatalogErrors'
import type { TicketCatalogRepository } from '../domain/repository/TicketCatalogRepository'

export class TicketTemplateManager {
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

	async create(params: CreateTicketTemplateParams): Promise<TicketTemplateDto> {
		const template = TicketTemplate.create(params)
		const created = await this.ticketCatalogRepository.createTemplate(template.toPrimitives())
		await this.eventBus?.publish(template.pullDomainEvents()).catch(() => undefined)
		return created
	}

	async update(id: string, params: UpdateTicketTemplateParams): Promise<TicketTemplateDto> {
		return this.ticketCatalogRepository.updateTemplate(id, params)
	}

	async remove(id: string): Promise<void> {
		const deleted = await this.ticketCatalogRepository.deleteTemplate(id)
		if (!deleted) {
			throw new TicketTemplateDoesNotExistError(id)
		}
	}
}
