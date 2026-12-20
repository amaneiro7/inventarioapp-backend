import { type CategoryRepository } from '../../../Category/Category/domain/repository/CategoryRepository'
import { type ModelSeriesRepository } from '../../../ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { type SoftwareRepository } from '../../../Software/Software/domain/repository/SoftwareRepository'
import { type OperatingSystemFamilyRepository } from '../../../Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { KnowledgeBaseRelationsValidator } from '../../Shared/domain/service/KnowledgeBaseRelationsValidator'
import { KnownError } from '../domain/entity/KnownError'
import { type KnownErrorParams } from '../domain/entity/KnownError.dto'
import { type KnownErrorRepository } from '../domain/repository/KnownErrorRepository'
import { KnownErrorCodeUniquenessChecker } from '../domain/service/KnownErrorCheckers'

export class KnownErrorCreator {
	private readonly knownErrorRepository: KnownErrorRepository
	private readonly codeChecker: KnownErrorCodeUniquenessChecker
	private readonly relationsValidator: KnowledgeBaseRelationsValidator
	private readonly eventBus: EventBus

	constructor({
		knownErrorRepository,
		categoryRepository,
		modelSeriesRepository,
		softwareRepository,
		operatingSystemFamilyRepository,
		eventBus
	}: {
		knownErrorRepository: KnownErrorRepository
		categoryRepository: CategoryRepository
		modelSeriesRepository: ModelSeriesRepository
		softwareRepository: SoftwareRepository
		operatingSystemFamilyRepository: OperatingSystemFamilyRepository
		eventBus: EventBus
	}) {
		this.knownErrorRepository = knownErrorRepository
		this.codeChecker = new KnownErrorCodeUniquenessChecker(knownErrorRepository)
		this.relationsValidator = new KnowledgeBaseRelationsValidator({
			categoryRepository,
			modelSeriesRepository,
			softwareRepository,
			operatingSystemFamilyRepository
		})
		this.eventBus = eventBus
	}

	async run(params: KnownErrorParams): Promise<{ id: string }> {
		const entity = KnownError.create(params)

		await Promise.all([
			this.codeChecker.ensureUnique(entity.codeValue),
			this.relationsValidator.validate({
				categoryIds: entity.categoryIdsValue,
				modelIds: entity.modelIdsValue,
				softwareIds: entity.softwareIdsValue,
				operatingSystemFamilyIds: entity.operatingSystemFamilyIdsValue
			})
		])

		await this.knownErrorRepository.save(entity.toPrimitives())
		await this.eventBus.publish(entity.pullDomainEvents())
		return { id: entity.idValue }
	}
}
