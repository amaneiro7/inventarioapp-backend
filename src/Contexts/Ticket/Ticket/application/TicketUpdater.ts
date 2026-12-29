import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { TicketActivityTypeEnum } from '../../domain/TicketEnums'
import { Ticket } from '../domain/entity/Ticket'
import type { TicketActorContext, TicketDto, UpdateTicketInput } from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import { assertTicketInUnidadScope, requireTicket } from './TicketScopeValidator'

export class TicketUpdater {
	private readonly ticketRepository: TicketRepository

	constructor({ ticketRepository }: { ticketRepository: TicketRepository }) {
		this.ticketRepository = ticketRepository
	}

	async run(actor: TicketActorContext, ticketId: string, input: UpdateTicketInput): Promise<TicketDto> {
		const existing = await requireTicket(this.ticketRepository, ticketId)
		const isReporterOrAffected =
			existing.reporterUserId === actor.userId || existing.affectedEmployeeId === actor.employeeId
		if (!actor.isAdmin && !actor.canUpdate && !isReporterOrAffected) {
			throw new ForbiddenError('No tienes permiso para editar este ticket.')
		}
		if (!actor.isAdmin && !actor.canManageCrossUnit && !isReporterOrAffected) {
			assertTicketInUnidadScope(actor, existing)
		}

		const entity = Ticket.fromPrimitives(existing)
		entity.assertExpectedVersion(input.version)
		const expectedVersion = existing.version

		const canChangePriority = actor.isAdmin || actor.canAssign || actor.canResolve
		entity.updateFields({
			title: input.title,
			description: input.description,
			priority: canChangePriority ? input.priority : undefined,
			locationId: input.locationId,
			locationDetail: input.locationDetail,
			contactPhone: input.contactPhone,
			deviceId: input.deviceId,
			softwareId: input.softwareId,
			knownErrorId: input.knownErrorId,
			customFields: input.customFields
		})

		return this.ticketRepository.save(entity.toPrimitives(), expectedVersion, {
			actorUserId: actor.userId,
			activityType: TicketActivityTypeEnum.STATUS_CHANGED,
			description: 'Datos del ticket actualizados.',
			metadata: {
				updatedFields: Object.keys(input).filter(
					k => k !== 'version' && (canChangePriority || k !== 'priority')
				)
			}
		})
	}
}
