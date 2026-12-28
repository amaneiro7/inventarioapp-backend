import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { type CargoRepository } from '../../../employee/Cargo/domain/repository/CargoRepository'
import { type CategoryRepository } from '../../../Category/Category/domain/repository/CategoryRepository'
import { type SoftwareRepository } from '../../Software/domain/repository/SoftwareRepository'
import { type SoftwareLicenseRepository } from '../../SoftwareLicense/domain/repository/SoftwareLicenseRepository'
import { SoftwareProfile } from '../domain/entity/SoftwareProfile'
import { type SoftwareProfileParams } from '../domain/entity/SoftwareProfile.dto'
import { SoftwareProfileAlreadyExistError } from '../domain/errors/SoftwareProfileErrors'
import { type SoftwareProfileRepository } from '../domain/repository/SoftwareProfileRepository'
import { ensureProfileReferencesExist } from './ensureProfileReferencesExist'

export class SoftwareProfileCreator {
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

	async run(params: SoftwareProfileParams): Promise<{ id: string }> {
		const existing = await this.softwareProfileRepository.findByName(params.name)
		if (existing) {
			throw new SoftwareProfileAlreadyExistError(params.name)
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

		const profile = SoftwareProfile.create(params)
		await this.softwareProfileRepository.save(profile.toPrimitives())
		await this.eventBus.publish(profile.pullDomainEvents())
		return { id: profile.idValue }
	}
}
