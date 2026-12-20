import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { SoftwareLicense } from '../domain/entity/SoftwareLicense'
import { SoftwareLicenseDoesNotExistError } from '../domain/errors/SoftwareLicenseErrors'
import { type SoftwareLicenseRepository } from '../domain/repository/SoftwareLicenseRepository'
import { SoftwareLicenseId } from '../domain/valueObject/SoftwareLicenseId'

export class SoftwareLicenseRemover {
	private readonly softwareLicenseRepository: SoftwareLicenseRepository
	private readonly eventBus: EventBus

	constructor({
		softwareLicenseRepository,
		eventBus
	}: {
		softwareLicenseRepository: SoftwareLicenseRepository
		eventBus: EventBus
	}) {
		this.softwareLicenseRepository = softwareLicenseRepository
		this.eventBus = eventBus
	}

	async run({ id }: { id: string }): Promise<void> {
		const validId = new SoftwareLicenseId(id).value
		const stored = await this.softwareLicenseRepository.findById(validId)
		if (!stored) {
			throw new SoftwareLicenseDoesNotExistError(validId)
		}

		const activeCount = await this.softwareLicenseRepository.countActiveAssignments(validId)
		if (activeCount > 0) {
			throw new InvalidArgumentError(
				`No se puede eliminar la licencia porque tiene ${activeCount} asignación(es) activa(s).`
			)
		}

		const entity = SoftwareLicense.fromPrimitives(stored)
		entity.delete()

		await this.softwareLicenseRepository.remove(validId)
		await this.eventBus.publish(entity.pullDomainEvents())
	}
}
