import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { type Primitives } from '../../../../Shared/domain/value-object/Primitives'
import { CategoryId } from '../../../../Category/Category/domain/valueObject/CategoryId'
import { ModelSeriesId } from '../../../../ModelSeries/ModelSeries/domain/valueObject/ModelSeriesId'
import { SoftwareId } from '../../../../Software/Software/domain/valueObject/SoftwareId'
import { OperatingSystemFamilyId } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/valueObject/OperatingSystemFamilyId'
import { UserId } from '../../../../User/user/domain/valueObject/UserId'
import { KnownErrorId } from '../valueObject/KnownErrorId'
import { KnownErrorCode } from '../valueObject/KnownErrorCode'
import { KnownErrorTechnicalCode } from '../valueObject/KnownErrorTechnicalCode'
import { KnownErrorTitle } from '../valueObject/KnownErrorTitle'
import { KnownErrorSymptoms } from '../valueObject/KnownErrorSymptoms'
import { KnownErrorRootCause } from '../valueObject/KnownErrorRootCause'
import { KnownErrorResolutionSteps } from '../valueObject/KnownErrorResolutionSteps'
import { KnownErrorWorkaround } from '../valueObject/KnownErrorWorkaround'
import { KnownErrorSeverity } from '../valueObject/KnownErrorSeverity'
import { KnownErrorStatus } from '../valueObject/KnownErrorStatus'
import { KnownErrorOccurrenceCount } from '../valueObject/KnownErrorOccurrenceCount'
import { KnownErrorVersion } from '../valueObject/KnownErrorVersion'
import { KnownErrorCreatedDomainEvent } from '../event/KnownErrorCreatedDomainEvent'
import { KnownErrorUpdatedDomainEvent } from '../event/KnownErrorUpdatedDomainEvent'
import { KnownErrorVerifiedDomainEvent } from '../event/KnownErrorVerifiedDomainEvent'
import { KnownErrorRemovedDomainEvent } from '../event/KnownErrorRemovedDomainEvent'
import {
	type KnownErrorDto,
	type KnownErrorParams,
	type KnownErrorPrimitives,
	type KnownErrorSeverityEnum,
	KnownErrorStatusEnum
} from './KnownError.dto'

/**
 * @class KnownError
 * @description Aggregate Root representing a cataloged technical issue/error, its symptoms, and resolution steps.
 */
export class KnownError extends AggregateRoot {
	constructor(
		private readonly id: KnownErrorId,
		private code: KnownErrorCode,
		private technicalCode: KnownErrorTechnicalCode,
		private title: KnownErrorTitle,
		private symptoms: KnownErrorSymptoms,
		private rootCause: KnownErrorRootCause,
		private resolutionSteps: KnownErrorResolutionSteps,
		private workaround: KnownErrorWorkaround,
		private severity: KnownErrorSeverity,
		private status: KnownErrorStatus,
		private occurrenceCount: KnownErrorOccurrenceCount,
		private readonly reportedByUserId: UserId,
		private verifiedByUserId: UserId | null,
		private readonly version: KnownErrorVersion,
		private categoryIds = new Set<CategoryId>(),
		private modelIds = new Set<ModelSeriesId>(),
		private softwareIds = new Set<SoftwareId>(),
		private operatingSystemFamilyIds = new Set<OperatingSystemFamilyId>()
	) {
		super()
	}

	static create(params: KnownErrorParams): KnownError {
		const id = KnownErrorId.random()
		const code = new KnownErrorCode(params.code)
		const title = new KnownErrorTitle(params.title)

		const entity = new KnownError(
			id,
			code,
			new KnownErrorTechnicalCode(params.technicalCode ?? null),
			title,
			new KnownErrorSymptoms(params.symptoms),
			new KnownErrorRootCause(params.rootCause ?? null),
			new KnownErrorResolutionSteps(params.resolutionSteps),
			new KnownErrorWorkaround(params.workaround ?? null),
			new KnownErrorSeverity(params.severity),
			new KnownErrorStatus(params.status ?? KnownErrorStatusEnum.DRAFT),
			new KnownErrorOccurrenceCount(params.occurrenceCount ?? 0),
			new UserId(params.reportedByUserId),
			params.verifiedByUserId ? new UserId(params.verifiedByUserId) : null,
			new KnownErrorVersion(0),
			new Set([...new Set(params.categoryIds ?? [])].map(cId => new CategoryId(cId))),
			new Set([...new Set(params.modelIds ?? [])].map(mId => new ModelSeriesId(mId))),
			new Set([...new Set(params.softwareIds ?? [])].map(sId => new SoftwareId(sId))),
			new Set([...new Set(params.operatingSystemFamilyIds ?? [])].map(oId => new OperatingSystemFamilyId(oId)))
		)

		entity.record(
			new KnownErrorCreatedDomainEvent({
				aggregateId: id.value,
				code: code.value,
				title: title.value,
				reportedByUserId: params.reportedByUserId
			})
		)

		return entity
	}

	static fromPrimitives(primitives: KnownErrorDto & Partial<KnownErrorPrimitives>): KnownError {
		const categoryIds: string[] = primitives.categoryIds ?? (primitives.categories ?? []).map(c => c.id)
		const modelIds: string[] = primitives.modelIds ?? (primitives.models ?? []).map(m => m.id)
		const softwareIds: string[] = primitives.softwareIds ?? (primitives.softwares ?? []).map(s => s.id)
		const osFamilyIds: string[] =
			primitives.operatingSystemFamilyIds ?? (primitives.operatingSystemFamilies ?? []).map(o => o.id)

		return new KnownError(
			new KnownErrorId(primitives.id),
			new KnownErrorCode(primitives.code),
			new KnownErrorTechnicalCode(primitives.technicalCode ?? null),
			new KnownErrorTitle(primitives.title),
			new KnownErrorSymptoms(primitives.symptoms),
			new KnownErrorRootCause(primitives.rootCause ?? null),
			new KnownErrorResolutionSteps(primitives.resolutionSteps),
			new KnownErrorWorkaround(primitives.workaround ?? null),
			new KnownErrorSeverity(primitives.severity),
			new KnownErrorStatus(primitives.status),
			new KnownErrorOccurrenceCount(primitives.occurrenceCount ?? 0),
			new UserId(primitives.reportedByUserId),
			primitives.verifiedByUserId ? new UserId(primitives.verifiedByUserId) : null,
			new KnownErrorVersion(primitives.version ?? 0),
			new Set([...new Set(categoryIds)].map(cId => new CategoryId(cId))),
			new Set([...new Set(modelIds)].map(mId => new ModelSeriesId(mId))),
			new Set([...new Set(softwareIds)].map(sId => new SoftwareId(sId))),
			new Set([...new Set(osFamilyIds)].map(oId => new OperatingSystemFamilyId(oId)))
		)
	}

	toPrimitives(): KnownErrorPrimitives {
		return {
			id: this.idValue,
			code: this.codeValue,
			technicalCode: this.technicalCodeValue,
			title: this.titleValue,
			symptoms: this.symptomsValue,
			rootCause: this.rootCauseValue,
			resolutionSteps: this.resolutionStepsValue,
			workaround: this.workaroundValue,
			severity: this.severityValue,
			status: this.statusValue,
			occurrenceCount: this.occurrenceCountValue,
			reportedByUserId: this.reportedByUserIdValue,
			verifiedByUserId: this.verifiedByUserIdValue,
			version: this.versionValue,
			categoryIds: this.categoryIdsValue,
			modelIds: this.modelIdsValue,
			softwareIds: this.softwareIdsValue,
			operatingSystemFamilyIds: this.operatingSystemFamilyIdsValue
		}
	}

	updateCode(newCode: string): void {
		this.code = new KnownErrorCode(newCode)
	}

	updateTechnicalCode(newTechnicalCode: string | null): void {
		this.technicalCode = new KnownErrorTechnicalCode(newTechnicalCode)
	}

	updateTitle(newTitle: string): void {
		this.title = new KnownErrorTitle(newTitle)
	}

	updateSymptoms(newSymptoms: string): void {
		this.symptoms = new KnownErrorSymptoms(newSymptoms)
	}

	updateRootCause(newRootCause: string | null): void {
		this.rootCause = new KnownErrorRootCause(newRootCause)
	}

	updateResolutionSteps(newSteps: string): void {
		this.resolutionSteps = new KnownErrorResolutionSteps(newSteps)
	}

	updateWorkaround(newWorkaround: string | null): void {
		this.workaround = new KnownErrorWorkaround(newWorkaround)
	}

	updateSeverity(newSeverity: KnownErrorSeverityEnum): void {
		this.severity = new KnownErrorSeverity(newSeverity)
	}

	updateStatus(newStatus: KnownErrorStatusEnum): void {
		this.status = new KnownErrorStatus(newStatus)
	}

	updateOccurrenceCount(count: number): void {
		this.occurrenceCount = new KnownErrorOccurrenceCount(count)
	}

	incrementOccurrence(): void {
		this.occurrenceCount = new KnownErrorOccurrenceCount(this.occurrenceCountValue + 1)
	}

	verify(verifiedByUserId: string, nextStatus?: KnownErrorStatusEnum): void {
		const targetStatus =
			nextStatus ??
			(this.statusValue === KnownErrorStatusEnum.DRAFT ? KnownErrorStatusEnum.ACTIVE : this.statusValue)
		this.status = new KnownErrorStatus(targetStatus)
		this.verifiedByUserId = new UserId(verifiedByUserId)
		this.record(
			new KnownErrorVerifiedDomainEvent({
				aggregateId: this.idValue,
				code: this.codeValue,
				status: this.statusValue,
				verifiedByUserId
			})
		)
	}

	updateCategoryIds(ids: string[]): void {
		this.categoryIds = new Set([...new Set(ids)].map(id => new CategoryId(id)))
	}

	updateModelIds(ids: string[]): void {
		this.modelIds = new Set([...new Set(ids)].map(id => new ModelSeriesId(id)))
	}

	updateSoftwareIds(ids: string[]): void {
		this.softwareIds = new Set([...new Set(ids)].map(id => new SoftwareId(id)))
	}

	updateOperatingSystemFamilyIds(ids: string[]): void {
		this.operatingSystemFamilyIds = new Set([...new Set(ids)].map(id => new OperatingSystemFamilyId(id)))
	}

	registerUpdateEvent(changes: Array<{ field: string; oldValue: unknown; newValue: unknown }>): void {
		this.record(
			new KnownErrorUpdatedDomainEvent({
				aggregateId: this.idValue,
				changes
			})
		)
	}

	delete(): void {
		this.record(
			new KnownErrorRemovedDomainEvent({
				aggregateId: this.idValue,
				code: this.codeValue,
				title: this.titleValue
			})
		)
	}

	get idValue(): Primitives<KnownErrorId> {
		return this.id.value
	}

	get codeValue(): string {
		return this.code.value
	}

	get technicalCodeValue(): string | null {
		return this.technicalCode.value
	}

	get titleValue(): string {
		return this.title.value
	}

	get symptomsValue(): string {
		return this.symptoms.value
	}

	get rootCauseValue(): string | null {
		return this.rootCause.value
	}

	get resolutionStepsValue(): string {
		return this.resolutionSteps.value
	}

	get workaroundValue(): string | null {
		return this.workaround.value
	}

	get severityValue(): KnownErrorSeverityEnum {
		return this.severity.value
	}

	get statusValue(): KnownErrorStatusEnum {
		return this.status.value
	}

	get occurrenceCountValue(): number {
		return this.occurrenceCount.value
	}

	get reportedByUserIdValue(): string {
		return this.reportedByUserId.value
	}

	get verifiedByUserIdValue(): string | null {
		return this.verifiedByUserId?.value ?? null
	}

	get versionValue(): number {
		return this.version.value
	}

	get categoryIdsValue(): string[] {
		return Array.from(this.categoryIds).map(c => c.value)
	}

	get modelIdsValue(): string[] {
		return Array.from(this.modelIds).map(m => m.value)
	}

	get softwareIdsValue(): string[] {
		return Array.from(this.softwareIds).map(s => s.value)
	}

	get operatingSystemFamilyIdsValue(): string[] {
		return Array.from(this.operatingSystemFamilyIds).map(o => o.value)
	}
}
