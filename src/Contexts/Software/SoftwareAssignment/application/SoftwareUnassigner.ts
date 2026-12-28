import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { SoftwareAssignment } from '../domain/entity/SoftwareAssignment'
import { type SoftwareAssignmentStatusEnum } from '../domain/entity/SoftwareAssignment.dto'
import { SoftwareAssignmentDoesNotExistError } from '../domain/errors/SoftwareAssignmentErrors'
import { type SoftwareAssignmentRepository } from '../domain/repository/SoftwareAssignmentRepository'
import { SoftwareAssignmentId } from '../domain/valueObject/SoftwareAssignmentId'

export class SoftwareUnassigner {
	private readonly softwareAssignmentRepository: SoftwareAssignmentRepository
	private readonly eventBus: EventBus

	constructor({
		softwareAssignmentRepository,
		eventBus
	}: {
		softwareAssignmentRepository: SoftwareAssignmentRepository
		eventBus: EventBus
	}) {
		this.softwareAssignmentRepository = softwareAssignmentRepository
		this.eventBus = eventBus
	}

	async run({
		id,
		status,
		notes,
		user
	}: {
		id: string
		status?: SoftwareAssignmentStatusEnum.UNINSTALLED | SoftwareAssignmentStatusEnum.REVOKED
		notes?: string | null
		user?: JwtPayloadUser
	}): Promise<void> {
		const validId = new SoftwareAssignmentId(id).value
		const stored = await this.softwareAssignmentRepository.findById(validId)
		if (!stored) {
			throw new SoftwareAssignmentDoesNotExistError(validId)
		}

		const entity = SoftwareAssignment.fromPrimitives(stored)
		entity.unassign(status, notes)

		await this.softwareAssignmentRepository.save(entity.toPrimitives())
		const events = entity.pullDomainEvents()
		if (user?.sub) {
			events.forEach(event => Object.assign(event, { userId: user.sub }))
		}
		await this.eventBus.publish(events)
	}
}
