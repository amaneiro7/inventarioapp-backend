import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { EventBus } from '../../../Shared/domain/event/EventBus'
import type { Logger } from '../../../Shared/domain/Logger'
import { TicketActivityTypeEnum } from '../../domain/TicketEnums'
import { TicketRoutingEngine } from '../../domain/TicketRoutingEngine'
import {
	TicketCategoryDoesNotExistError,
	TicketTemplateDoesNotExistError
} from '../../Catalog/domain/errors/TicketCatalogErrors'
import type { TicketCatalogRepository } from '../../Catalog/domain/repository/TicketCatalogRepository'
import { Ticket } from '../domain/entity/Ticket'
import type {
	CancelAndCloneTicketInput,
	RedirectTicketInput,
	TicketActorContext,
	TicketDetailDto,
	TicketDto
} from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import type { TicketCreator } from './TicketCreator'
import { assertTicketInUnidadScope, publishEventsBestEffort, requireTicket } from './TicketScopeValidator'

export class TicketRedirector {
	private readonly ticketRepository: TicketRepository
	private readonly ticketCatalogRepository: TicketCatalogRepository
	private readonly ticketCreator: TicketCreator
	private readonly eventBus?: EventBus
	private readonly logger?: Logger

	constructor({
		ticketRepository,
		ticketCatalogRepository,
		ticketCreator,
		eventBus,
		logger
	}: {
		ticketRepository: TicketRepository
		ticketCatalogRepository: TicketCatalogRepository
		ticketCreator: TicketCreator
		eventBus?: EventBus
		logger?: Logger
	}) {
		this.ticketRepository = ticketRepository
		this.ticketCatalogRepository = ticketCatalogRepository
		this.ticketCreator = ticketCreator
		this.eventBus = eventBus
		this.logger = logger
	}

	async redirect(actor: TicketActorContext, ticketId: string, input: RedirectTicketInput): Promise<TicketDto> {
		if (!actor.isAdmin && !actor.canRedirect) {
			throw new ForbiddenError('No tienes permiso para redirigir tickets.')
		}
		const reason = input.reason?.trim()
		if (!reason) {
			throw new InvalidArgumentError('Debe indicar el motivo de redirección.')
		}

		const existing = await requireTicket(this.ticketRepository, ticketId)
		assertTicketInUnidadScope(actor, existing)

		const newTemplate = await this.ticketCatalogRepository.findTemplateById(input.templateId)
		if (!newTemplate || !newTemplate.isActive) {
			throw new TicketTemplateDoesNotExistError(input.templateId)
		}
		const newCategory = await this.ticketCatalogRepository.findCategoryById(newTemplate.categoryId)
		if (!newCategory) {
			throw new TicketCategoryDoesNotExistError(newTemplate.categoryId)
		}

		let targetUnidadId = input.assignedUnidadId ?? null
		if (!targetUnidadId) {
			const [rules, locationGeo] = await Promise.all([
				this.ticketCatalogRepository.listRoutingRules({
					areaId: newCategory.areaId,
					categoryId: newCategory.id,
					templateId: newTemplate.id,
					includeInactive: false
				}),
				existing.locationId
					? this.ticketCatalogRepository.findLocationGeoContext(existing.locationId)
					: Promise.resolve(null)
			])
			targetUnidadId = TicketRoutingEngine.resolveTargetUnidad({
				template: newTemplate,
				areaId: newCategory.areaId,
				categoryId: newCategory.id,
				categoryDefaultUnidadId: newCategory.defaultUnidadId,
				locationGeo,
				rules
			}).targetUnidadId
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		entity.redirect({
			templateId: newTemplate.id,
			areaId: newCategory.areaId,
			categoryId: newCategory.id,
			type: newTemplate.type,
			priority: newTemplate.defaultPriority,
			assignedUnidadId: targetUnidadId,
			firstResponseMinutes: newTemplate.firstResponseMinutes,
			resolutionMinutes: newTemplate.resolutionMinutes
		})

		const saved = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.REDIRECTED,
			description: `Ticket redirigido a "${newTemplate.name}". Motivo: ${reason}`,
			metadata: {
				previousTemplateId: existing.templateId,
				previousUnidadId: existing.assignedUnidadId,
				newTemplateId: newTemplate.id,
				newUnidadId: targetUnidadId,
				reason
			}
		})
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)
		return saved
	}

	async cancelAndClone(
		actor: TicketActorContext,
		ticketId: string,
		input: CancelAndCloneTicketInput
	): Promise<{ cancelledTicket: TicketDto; clonedTicket: TicketDetailDto }> {
		if (!actor.isAdmin && !actor.canRedirect && !actor.canCancel) {
			throw new ForbiddenError('No tienes permiso para anular y clonar tickets.')
		}
		const reason = input.reason?.trim()
		if (!reason) {
			throw new InvalidArgumentError('Debe indicar el motivo para anular y clonar el ticket.')
		}

		const existing = await requireTicket(this.ticketRepository, ticketId)
		assertTicketInUnidadScope(actor, existing)

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		const clonedTicket = await this.ticketCreator.run(
			actor,
			{
				templateId: input.templateId,
				title: input.title ?? existing.title,
				description: input.description ?? existing.description,
				affectedEmployeeId: existing.affectedEmployeeId,
				locationId: input.locationId !== undefined ? input.locationId : existing.locationId,
				locationDetail: existing.locationDetail,
				contactPhone: existing.contactPhone,
				deviceId: existing.deviceId,
				softwareId: existing.softwareId,
				customFields: existing.customFields
			},
			{ parentTicketId: existing.id }
		)

		entity.cancel({ reason: `Anulado y clonado hacia ${clonedTicket.code}. Motivo: ${reason}` })
		const cancelledTicket = await this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.CANCELLED_AND_CLONED,
			description: `Ticket anulado y clonado como ${clonedTicket.code}. Motivo: ${reason}`,
			metadata: { clonedTicketId: clonedTicket.id, clonedTicketCode: clonedTicket.code, reason }
		})
		await publishEventsBestEffort(this.eventBus, entity.pullDomainEvents(), this.logger)

		return { cancelledTicket, clonedTicket }
	}
}
