import { OptimisticConcurrencyError } from '../../../Shared/domain/errors/OptimisticConcurrencyError'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { type CargoRepository } from '../../../employee/Cargo/domain/repository/CargoRepository'
import { type CategoryRepository } from '../../../Category/Category/domain/repository/CategoryRepository'
import { type SoftwareRepository } from '../../Software/domain/repository/SoftwareRepository'
import { type SoftwareLicenseRepository } from '../../SoftwareLicense/domain/repository/SoftwareLicenseRepository'
import { SoftwareProfile } from '../domain/entity/SoftwareProfile'
import { type SoftwareProfileParams } from '../domain/entity/SoftwareProfile.dto'
import {
	SoftwareProfileAlreadyExistError,
	SoftwareProfileDoesNotExistError
} from '../domain/errors/SoftwareProfileErrors'
import { SoftwareProfileId } from '../domain/valueObject/SoftwareProfileId'
import { type SoftwareProfileRepository } from '../domain/repository/SoftwareProfileRepository'
import { ensureProfileReferencesExist } from './ensureProfileReferencesExist'

export class SoftwareProfileUpdater {
	private readonly softwareProfileRepository: SoftwareProfileRepository
	private readonly softwareRepository: SoftwareRepository
	private readonly softwareLicenseRepository: SoftwareLicenseRepository
	private readonly cargoRepository: CargoRepository
	private readonly categoryRepository: CategoryRepository
	private readonly eventBus: EventBus

	constructor({
		softwareProfileRepository,
		softwareRepository,
		softwareLicenseRepository,
		cargoRepository,
		categoryRepository,
		eventBus
	}: {
		softwareProfileRepository: SoftwareProfileRepository
		softwareRepository: SoftwareRepository
		softwareLicenseRepository: SoftwareLicenseRepository
		cargoRepository: CargoRepository
		categoryRepository: CategoryRepository
		eventBus: EventBus
	}) {
		this.softwareProfileRepository = softwareProfileRepository
		this.softwareRepository = softwareRepository
		this.softwareLicenseRepository = softwareLicenseRepository
		this.cargoRepository = cargoRepository
		this.categoryRepository = categoryRepository
		this.eventBus = eventBus
	}

	async run({ id, params }: { id: string; params: Partial<SoftwareProfileParams> }): Promise<void> {
		const validId = new SoftwareProfileId(id).value
		const stored = await this.softwareProfileRepository.findById(validId)
		if (!stored) {
			throw new SoftwareProfileDoesNotExistError(validId)
		}

		if (params.version !== undefined && Number(params.version) !== (stored.version ?? 0)) {
			throw new OptimisticConcurrencyError()
		}

		if (params.name !== undefined && params.name.trim().toLowerCase() !== stored.name.toLowerCase()) {
			const duplicate = await this.softwareProfileRepository.findByName(params.name)
			if (duplicate && duplicate.id !== validId) {
				throw new SoftwareProfileAlreadyExistError(params.name)
			}
		}

		await ensureProfileReferencesExist({
			items: params.items,
			cargoIds: params.cargoIds,
			categoryIds: params.categoryIds,
			softwareRepository: this.softwareRepository,
			softwareLicenseRepository: this.softwareLicenseRepository,
			cargoRepository: this.cargoRepository,
			categoryRepository: this.categoryRepository
		})

		const entity = SoftwareProfile.fromPrimitives(stored)
		const changes = entity.update(params)
		if (changes.length > 0) {
			await this.softwareProfileRepository.save(entity.toPrimitives())
			await this.eventBus.publish(entity.pullDomainEvents())
		}
	}
}
