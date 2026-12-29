import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { TicketActorContext, TicketListResult, TicketListView } from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'

export class TicketFinderAll {
	private readonly ticketRepository: TicketRepository

	constructor({ ticketRepository }: { ticketRepository: TicketRepository }) {
		this.ticketRepository = ticketRepository
	}

	async run(
		actor: TicketActorContext,
		query: {
			view?: string
			status?: string
			areaId?: string
			categoryId?: string
			priority?: string
			slaStatus?: string
			assignedUnidadId?: string
			assignedToUserId?: string
			search?: string
			page?: number
			pageSize?: number
		}
	): Promise<TicketListResult> {
		const requestedView = (query.view ?? (actor.canReadList ? 'queue' : 'my')) as TicketListView
		const allowedViews = new Set<TicketListView>(['my', 'queue', 'assigned', 'approvals', 'all'])
		if (!allowedViews.has(requestedView)) {
			throw new InvalidArgumentError(`Vista de tickets inválida: "${query.view}".`)
		}

		if (
			(requestedView === 'queue' || requestedView === 'assigned' || requestedView === 'all') &&
			!actor.isAdmin &&
			!actor.canReadList
		) {
			throw new ForbiddenError('No tienes permiso para consultar colas o listados generales de tickets.')
		}
		if (requestedView === 'approvals' && !actor.isAdmin && !actor.canApprove && !actor.canReadList) {
			throw new ForbiddenError('No tienes permiso para consultar aprobaciones pendientes.')
		}

		return this.ticketRepository.list({
			view: requestedView,
			actorUserId: actor.userId,
			actorUnidadId: actor.unidadId,
			accessibleUnidadIds: actor.accessibleUnidadIds,
			isAdmin: actor.isAdmin,
			canManageCrossUnit: actor.canManageCrossUnit,
			status: query.status,
			areaId: query.areaId,
			categoryId: query.categoryId,
			priority: query.priority,
			slaStatus: query.slaStatus,
			assignedUnidadId: query.assignedUnidadId,
			assignedToUserId: query.assignedToUserId,
			search: query.search,
			page: query.page,
			pageSize: query.pageSize
		})
	}
}
