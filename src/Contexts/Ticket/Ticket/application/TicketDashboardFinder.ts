import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type { TicketActorContext, TicketDashboardMetricsDto } from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'

/**
 * @class TicketDashboardFinder
 * @description Computes scoped ticket operational metrics (SLA, CSAT, FCR, breakdowns) for dashboards.
 */
export class TicketDashboardFinder {
	private readonly ticketRepository: TicketRepository

	constructor({ ticketRepository }: { ticketRepository: TicketRepository }) {
		this.ticketRepository = ticketRepository
	}

	async run(
		actor: TicketActorContext,
		query: {
			from?: string
			to?: string
			areaId?: string
			assignedUnidadId?: string
		}
	): Promise<TicketDashboardMetricsDto> {
		const from = this.parseOptionalDate(query.from, 'from')
		const to = this.parseOptionalDate(query.to, 'to')

		if (from && to && from.getTime() > to.getTime()) {
			throw new InvalidArgumentError('La fecha "from" no puede ser posterior a "to".')
		}

		const effectiveUnidadIds =
			actor.accessibleUnidadIds.length > 0 ? actor.accessibleUnidadIds : actor.unidadId ? [actor.unidadId] : []

		if (query.assignedUnidadId && !actor.isAdmin && !actor.canManageCrossUnit) {
			if (!effectiveUnidadIds.includes(query.assignedUnidadId)) {
				throw new ForbiddenError('No tienes permiso para consultar métricas de otra unidad.')
			}
		}

		return this.ticketRepository.getDashboardMetrics({
			from,
			to,
			areaId: query.areaId,
			assignedUnidadId: query.assignedUnidadId,
			accessibleUnidadIds: effectiveUnidadIds,
			isAdmin: actor.isAdmin,
			canManageCrossUnit: actor.canManageCrossUnit
		})
	}

	private parseOptionalDate(value: string | undefined, fieldName: string): Date | undefined {
		if (!value) return undefined
		const parsed = new Date(value)
		if (Number.isNaN(parsed.getTime())) {
			throw new InvalidArgumentError(`El parámetro "${fieldName}" no es una fecha válida.`)
		}
		return parsed
	}
}
