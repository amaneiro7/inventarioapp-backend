import { type CategoryRepository } from '../../../Category/Category/domain/repository/CategoryRepository'
import { type ModelSeriesRepository } from '../../../ModelSeries/ModelSeries/domain/repository/ModelSeriesRepository'
import { type SoftwareRepository } from '../../../Software/Software/domain/repository/SoftwareRepository'
import { type OperatingSystemFamilyRepository } from '../../../Features/OperatingSystem/OperatingSystemFamily/domain/repository/OperatingSystemFamilyRepository'
import { OptimisticConcurrencyError } from '../../../Shared/domain/errors/OptimisticConcurrencyError'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { KnowledgeBaseRelationsValidator } from '../../Shared/domain/service/KnowledgeBaseRelationsValidator'
import { KnownError } from '../domain/entity/KnownError'
import { type KnownErrorParams } from '../domain/entity/KnownError.dto'
import { KnownErrorDoesNotExistError } from '../domain/errors/KnownErrorErrors'
import { type KnownErrorRepository } from '../domain/repository/KnownErrorRepository'
import { KnownErrorCodeUniquenessChecker } from '../domain/service/KnownErrorCheckers'
import { KnownErrorId } from '../domain/valueObject/KnownErrorId'

export type KnownErrorUpdateParams = Partial<Omit<KnownErrorParams, 'reportedByUserId' | 'verifiedByUserId'>> & {
	incrementOccurrence?: boolean
	version?: number
}

export class KnownErrorUpdater {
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

	async run({
		id,
		params,
		user
	}: {
		id: string
		params: KnownErrorUpdateParams
		user?: JwtPayloadUser
	}): Promise<void> {
		const validId = new KnownErrorId(id).value
		const stored = await this.knownErrorRepository.findById(validId)
		if (!stored) {
			throw new KnownErrorDoesNotExistError(validId)
		}
		if (params.version !== undefined && Number(params.version) !== (stored.version ?? 0)) {
			throw new OptimisticConcurrencyError()
		}

		const entity = KnownError.fromPrimitives(stored)
		const changes: Array<{ field: string; oldValue: unknown; newValue: unknown }> = []
		const validations: Promise<void>[] = []

		if (params.code !== undefined) {
			const normalizedCode = params.code.trim().toUpperCase()
			if (entity.codeValue !== normalizedCode) {
				validations.push(this.codeChecker.ensureUnique(normalizedCode, validId))
				changes.push({ field: 'code', oldValue: entity.codeValue, newValue: normalizedCode })
				entity.updateCode(normalizedCode)
			}
		}
		if (params.technicalCode !== undefined && entity.technicalCodeValue !== (params.technicalCode ?? null)) {
			changes.push({
				field: 'technicalCode',
				oldValue: entity.technicalCodeValue,
				newValue: params.technicalCode
			})
			entity.updateTechnicalCode(params.technicalCode)
		}
		if (params.title !== undefined) {
			const trimmedTitle = params.title.trim()
			if (entity.titleValue !== trimmedTitle) {
				changes.push({ field: 'title', oldValue: entity.titleValue, newValue: trimmedTitle })
				entity.updateTitle(trimmedTitle)
			}
		}
		if (params.symptoms !== undefined) {
			const trimmedSymptoms = params.symptoms.trim()
			if (entity.symptomsValue !== trimmedSymptoms) {
				changes.push({ field: 'symptoms', oldValue: entity.symptomsValue, newValue: trimmedSymptoms })
				entity.updateSymptoms(trimmedSymptoms)
			}
		}
		if (params.rootCause !== undefined && entity.rootCauseValue !== (params.rootCause ?? null)) {
			changes.push({ field: 'rootCause', oldValue: entity.rootCauseValue, newValue: params.rootCause })
			entity.updateRootCause(params.rootCause)
		}
		if (params.resolutionSteps !== undefined) {
			const trimmedResolution = params.resolutionSteps.trim()
			if (entity.resolutionStepsValue !== trimmedResolution) {
				changes.push({
					field: 'resolutionSteps',
					oldValue: entity.resolutionStepsValue,
					newValue: trimmedResolution
				})
				entity.updateResolutionSteps(trimmedResolution)
			}
		}
		if (params.workaround !== undefined && entity.workaroundValue !== (params.workaround ?? null)) {
			changes.push({ field: 'workaround', oldValue: entity.workaroundValue, newValue: params.workaround })
			entity.updateWorkaround(params.workaround)
		}
		if (params.severity !== undefined && entity.severityValue !== params.severity) {
			changes.push({ field: 'severity', oldValue: entity.severityValue, newValue: params.severity })
			entity.updateSeverity(params.severity)
		}
		if (params.status !== undefined && entity.statusValue !== params.status) {
			changes.push({ field: 'status', oldValue: entity.statusValue, newValue: params.status })
			entity.updateStatus(params.status)
		}
		if (params.occurrenceCount !== undefined && entity.occurrenceCountValue !== params.occurrenceCount) {
			changes.push({
				field: 'occurrenceCount',
				oldValue: entity.occurrenceCountValue,
				newValue: params.occurrenceCount
			})
			entity.updateOccurrenceCount(params.occurrenceCount)
		} else if (params.incrementOccurrence) {
			const prev = entity.occurrenceCountValue
			entity.incrementOccurrence()
			changes.push({ field: 'occurrenceCount', oldValue: prev, newValue: entity.occurrenceCountValue })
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

		await Promise.all(validations)

		if (changes.length > 0) {
			entity.registerUpdateEvent(changes)
			await this.knownErrorRepository.save(entity.toPrimitives())
			const events = entity.pullDomainEvents()
			if (user?.sub) {
				events.forEach(event => Object.assign(event, { userId: user.sub }))
			}
			await this.eventBus.publish(events)
		}
	}
}
