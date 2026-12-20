import { type CategoryRepository } from '../../../Category/Category/domain/repository/CategoryRepository'
import { type ModelSeriesRepository } from '../../../ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { type SoftwareRepository } from '../../../Software/Software/domain/repository/SoftwareRepository'
import { type OperatingSystemFamilyRepository } from '../../../Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { type LocalPdfStorageService } from '../../../Shared/infrastructure/storage/LocalPdfStorageService'
import { KnowledgeBaseRelationsValidator } from '../../Shared/domain/service/KnowledgeBaseRelationsValidator'
import { Manual } from '../domain/entity/Manual'
import { type ManualParams } from '../domain/entity/Manual.dto'
import { type ManualRepository } from '../domain/repository/ManualRepository'
import { ManualSlugUniquenessChecker } from '../domain/service/ManualCheckers'

export interface UploadedManualFile {
	buffer: Buffer
	originalname: string
}

export class ManualCreator {
	private readonly manualRepository: ManualRepository
	private readonly slugChecker: ManualSlugUniquenessChecker
	private readonly relationsValidator: KnowledgeBaseRelationsValidator
	private readonly localPdfStorageService: LocalPdfStorageService
	private readonly eventBus: EventBus

	constructor({
		manualRepository,
		categoryRepository,
		modelSeriesRepository,
		softwareRepository,
		operatingSystemFamilyRepository,
		localPdfStorageService,
		eventBus
	}: {
		manualRepository: ManualRepository
		categoryRepository: CategoryRepository
		modelSeriesRepository: ModelSeriesRepository
		softwareRepository: SoftwareRepository
		operatingSystemFamilyRepository: OperatingSystemFamilyRepository
		localPdfStorageService: LocalPdfStorageService
		eventBus: EventBus
	}) {
		this.manualRepository = manualRepository
		this.slugChecker = new ManualSlugUniquenessChecker(manualRepository)
		this.relationsValidator = new KnowledgeBaseRelationsValidator({
			categoryRepository,
			modelSeriesRepository,
			softwareRepository,
			operatingSystemFamilyRepository
		})
		this.localPdfStorageService = localPdfStorageService
		this.eventBus = eventBus
	}

	async run({ params, file }: { params: ManualParams; file?: UploadedManualFile }): Promise<{ id: string }> {
		const entity = Manual.create(
			file
				? {
						...params,
						filePath: 'pending-upload',
						originalFileName: file.originalname,
						fileSizeBytes: file.buffer.length,
						mimeType: 'application/pdf'
					}
				: params
		)

		await Promise.all([
			this.slugChecker.ensureUnique(entity.slugValue),
			this.relationsValidator.validate({
				categoryIds: entity.categoryIdsValue,
				modelIds: entity.modelIdsValue,
				softwareIds: entity.softwareIdsValue,
				operatingSystemFamilyIds: entity.operatingSystemFamilyIdsValue
			})
		])

		let savedFilePath: string | null = null
		if (file) {
			const savedPdf = await this.localPdfStorageService.saveManualPdf({
				buffer: file.buffer,
				originalName: file.originalname
			})
			savedFilePath = savedPdf.filePath
			entity.attachFile(savedPdf)
		}

		try {
			await this.manualRepository.save(entity.toPrimitives())
		} catch (error) {
			await this.localPdfStorageService.deleteFile(savedFilePath)
			throw error
		}

		await this.eventBus.publish(entity.pullDomainEvents())
		return { id: entity.idValue }
	}
}
