import { CategoryExistenceChecker } from '../../../../Category/Category/domain/service/CategoryExistenceChecker'
import { type CategoryRepository } from '../../../../Category/Category/domain/repository/CategoryRepository'
import { ModelSeriesExistenceChecker } from '../../../../ModelSeries/ModelSeries/domain/service/ModelSeriesExistanceChecker'
import { type ModelSeriesRepository } from '../../../../ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { SoftwareExistenceChecker } from '../../../../Software/Software/domain/service/SoftwareCheckers'
import { type SoftwareRepository } from '../../../../Software/Software/domain/repository/SoftwareRepository'
import { OperatingSystemFamilyExistenceChecker } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/service/OperatingSystemFamilyExistanceChecker'
import { type OperatingSystemFamilyRepository } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'

export interface KnowledgeBaseRelationsRepositories {
	categoryRepository: CategoryRepository
	modelSeriesRepository: ModelSeriesRepository
	softwareRepository: SoftwareRepository
	operatingSystemFamilyRepository: OperatingSystemFamilyRepository
}

export class KnowledgeBaseRelationsValidator {
	private readonly categoryChecker: CategoryExistenceChecker
	private readonly modelChecker: ModelSeriesExistenceChecker
	private readonly softwareChecker: SoftwareExistenceChecker
	private readonly osFamilyChecker: OperatingSystemFamilyExistenceChecker

	constructor({
		categoryRepository,
		modelSeriesRepository,
		softwareRepository,
		operatingSystemFamilyRepository
	}: KnowledgeBaseRelationsRepositories) {
		this.categoryChecker = new CategoryExistenceChecker(categoryRepository)
		this.modelChecker = new ModelSeriesExistenceChecker(modelSeriesRepository)
		this.softwareChecker = new SoftwareExistenceChecker(softwareRepository)
		this.osFamilyChecker = new OperatingSystemFamilyExistenceChecker(operatingSystemFamilyRepository)
	}

	async validate(relations: {
		categoryIds?: string[]
		modelIds?: string[]
		softwareIds?: string[]
		operatingSystemFamilyIds?: string[]
	}): Promise<void> {
		await Promise.all([
			this.categoryChecker.ensureExist(relations.categoryIds),
			this.modelChecker.ensureExistMany(relations.modelIds),
			this.softwareChecker.ensureExistMany(relations.softwareIds),
			this.osFamilyChecker.ensureExist(relations.operatingSystemFamilyIds)
		])
	}
}
