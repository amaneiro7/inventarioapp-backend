import { type CategoryRepository } from '../../../Category/Category/domain/repository/CategoryRepository'
import { type ModelSeriesRepository } from '../../../ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { type SoftwareRepository } from '../../../Software/Software/domain/repository/SoftwareRepository'
import { type OperatingSystemFamilyRepository } from '../../../Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { OptimisticConcurrencyError } from '../../../Shared/domain/errors/OptimisticConcurrencyError'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { type LocalPdfStorageService } from '../../../Shared/infrastructure/storage/LocalPdfStorageService'
import { KnowledgeBaseRelationsValidator } from '../../Shared/domain/service/KnowledgeBaseRelationsValidator'
import { Manual } from '../domain/entity/Manual'
import { type ManualParams, ManualStatusEnum } from '../domain/entity/Manual.dto'
import { ManualDoesNotExistError } from '../domain/errors/ManualErrors'
import { type ManualRepository } from '../domain/repository/ManualRepository'
import { ManualSlugUniquenessChecker } from '../domain/service/ManualCheckers'
import { ManualId } from '../domain/valueObject/ManualId'
import { type UploadedManualFile } from './ManualCreator'

export type ManualUpdateParams = Partial<Omit<ManualParams, 'authorUserId' | 'updatedByUserId'>> & {
	removeFile?: boolean
	version?: number
}

export class ManualUpdater {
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

	async run({
		id,
		params,
		updatedByUserId,
		file
	}: {
		id: string
		params: ManualUpdateParams
		updatedByUserId: string
		file?: UploadedManualFile
	}): Promise<void> {
		const validId = new ManualId(id).value
		const stored = await this.manualRepository.findById(validId)
		if (!stored) {
			throw new ManualDoesNotExistError(validId)
		}
		if (params.version !== undefined && Number(params.version) !== (stored.version ?? 0)) {
			throw new OptimisticConcurrencyError()
		}

		const entity = Manual.fromPrimitives(stored)
		const oldFilePath = entity.filePathValue
		const changes: Array<{ field: string; oldValue: unknown; newValue: unknown }> = []
		const validations: Promise<void>[] = []

		if (file) {
			entity.attachFile({
				filePath: 'pending-upload',
				originalFileName: file.originalname,
				fileSizeBytes: file.buffer.length,
				mimeType: 'application/pdf'
			})
			changes.push({ field: 'filePath', oldValue: oldFilePath, newValue: file.originalname })
		} else if (params.removeFile && oldFilePath) {
			entity.clearFile()
			changes.push({ field: 'filePath', oldValue: oldFilePath, newValue: null })
		}

		if (params.title !== undefined) {
			const trimmedTitle = params.title.trim()
			if (entity.titleValue !== trimmedTitle) {
				changes.push({ field: 'title', oldValue: entity.titleValue, newValue: trimmedTitle })
				entity.updateTitle(trimmedTitle)
			}
		}
		if (params.slug !== undefined) {
			const normalizedSlug = params.slug.trim().toLowerCase()
			if (entity.slugValue !== normalizedSlug) {
				validations.push(this.slugChecker.ensureUnique(normalizedSlug, validId))
				changes.push({ field: 'slug', oldValue: entity.slugValue, newValue: normalizedSlug })
				entity.updateSlug(normalizedSlug)
			}
		}
		if (params.summary !== undefined && entity.summaryValue !== (params.summary ?? null)) {
			changes.push({ field: 'summary', oldValue: entity.summaryValue, newValue: params.summary })
			entity.updateSummary(params.summary)
		}
		if (params.manualType !== undefined && entity.manualTypeValue !== params.manualType) {
			changes.push({ field: 'manualType', oldValue: entity.manualTypeValue, newValue: params.manualType })
			entity.updateManualType(params.manualType)
		}
		if (params.format !== undefined && entity.formatValue !== params.format) {
			changes.push({ field: 'format', oldValue: entity.formatValue, newValue: params.format })
			entity.updateFormat(params.format)
		}
		if (params.content !== undefined && entity.contentValue !== (params.content ?? null)) {
			changes.push({ field: 'content', oldValue: entity.contentValue, newValue: params.content })
			entity.updateContent(params.content)
		}
		if (params.documentVersion !== undefined) {
			const trimmedVersion = params.documentVersion.trim()
			if (entity.documentVersionValue !== trimmedVersion) {
				changes.push({
					field: 'documentVersion',
					oldValue: entity.documentVersionValue,
					newValue: trimmedVersion
				})
				entity.updateDocumentVersion(trimmedVersion)
			}
		}
		if (params.status !== undefined && entity.statusValue !== params.status) {
			changes.push({ field: 'status', oldValue: entity.statusValue, newValue: params.status })
			if (params.status === ManualStatusEnum.PUBLISHED) {
				entity.publish(updatedByUserId)
			} else if (params.status === ManualStatusEnum.ARCHIVED) {
				entity.archive(updatedByUserId)
			} else {
				entity.setToDraft(updatedByUserId)
			}
		}

		const relationUpdates: {
			categoryIds?: string[]
			modelIds?: string[]
			softwareIds?: string[]
			operatingSystemFamilyIds?: string[]
		} = {}

		if (params.categoryIds !== undefined) {
			const nextSet = [...new Set(params.categoryIds)].sort()
			const prevSet = [...entity.categoryIdsValue].sort()
			if (JSON.stringify(nextSet) !== JSON.stringify(prevSet)) {
				relationUpdates.categoryIds = nextSet
				changes.push({ field: 'categoryIds', oldValue: prevSet, newValue: nextSet })
				entity.updateCategoryIds(nextSet)
			}
		}
		if (params.modelIds !== undefined) {
			const nextSet = [...new Set(params.modelIds)].sort()
			const prevSet = [...entity.modelIdsValue].sort()
			if (JSON.stringify(nextSet) !== JSON.stringify(prevSet)) {
				relationUpdates.modelIds = nextSet
				changes.push({ field: 'modelIds', oldValue: prevSet, newValue: nextSet })
				entity.updateModelIds(nextSet)
			}
		}
		if (params.softwareIds !== undefined) {
			const nextSet = [...new Set(params.softwareIds)].sort()
			const prevSet = [...entity.softwareIdsValue].sort()
			if (JSON.stringify(nextSet) !== JSON.stringify(prevSet)) {
				relationUpdates.softwareIds = nextSet
				changes.push({ field: 'softwareIds', oldValue: prevSet, newValue: nextSet })
				entity.updateSoftwareIds(nextSet)
			}
		}
		if (params.operatingSystemFamilyIds !== undefined) {
			const nextSet = [...new Set(params.operatingSystemFamilyIds)].sort()
			const prevSet = [...entity.operatingSystemFamilyIdsValue].sort()
			if (JSON.stringify(nextSet) !== JSON.stringify(prevSet)) {
				relationUpdates.operatingSystemFamilyIds = nextSet
				changes.push({ field: 'operatingSystemFamilyIds', oldValue: prevSet, newValue: nextSet })
				entity.updateOperatingSystemFamilyIds(nextSet)
			}
		}

		if (Object.keys(relationUpdates).length > 0) {
			validations.push(this.relationsValidator.validate(relationUpdates))
		}

		entity.ensureFormatAndPublishRequirements()
		await Promise.all(validations)

		if (changes.length === 0) {
			return
		}

		let newSavedFilePath: string | null = null
		if (file) {
			const savedPdf = await this.localPdfStorageService.saveManualPdf({
				buffer: file.buffer,
				originalName: file.originalname
			})
			newSavedFilePath = savedPdf.filePath
			entity.attachFile(savedPdf)
		}

		entity.updateUpdatedBy(updatedByUserId)
		entity.registerUpdateEvent(changes)

		try {
			await this.manualRepository.save(entity.toPrimitives())
		} catch (error) {
			await this.localPdfStorageService.deleteFile(newSavedFilePath)
			throw error
		}

		if (oldFilePath && (newSavedFilePath || params.removeFile)) {
			await this.localPdfStorageService.deleteFile(oldFilePath)
		}

		const events = entity.pullDomainEvents()
		events.forEach(event => Object.assign(event, { userId: updatedByUserId }))
		await this.eventBus.publish(events)
	}
}
