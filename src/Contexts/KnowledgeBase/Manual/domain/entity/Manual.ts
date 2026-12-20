import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { type Primitives } from '../../../../Shared/domain/value-object/Primitives'
import { CategoryId } from '../../../../Category/Category/domain/valueObject/CategoryId'
import { ModelSeriesId } from '../../../../ModelSeries/ModelSeries/domain/valueObject/ModelSeriesId'
import { SoftwareId } from '../../../../Software/Software/domain/valueObject/SoftwareId'
import { OperatingSystemFamilyId } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/valueObject/OperatingSystemFamilyId'
import { UserId } from '../../../../User/user/domain/valueObject/UserId'
import { ManualId } from '../valueObject/ManualId'
import { ManualTitle } from '../valueObject/ManualTitle'
import { ManualSlug } from '../valueObject/ManualSlug'
import { ManualSummary } from '../valueObject/ManualSummary'
import { ManualType } from '../valueObject/ManualType'
import { ManualFormat } from '../valueObject/ManualFormat'
import { ManualContent } from '../valueObject/ManualContent'
import { ManualFilePath } from '../valueObject/ManualFilePath'
import { ManualOriginalFileName } from '../valueObject/ManualOriginalFileName'
import { ManualFileSizeBytes } from '../valueObject/ManualFileSizeBytes'
import { ManualMimeType } from '../valueObject/ManualMimeType'
import { ManualDocumentVersion } from '../valueObject/ManualDocumentVersion'
import { ManualStatus } from '../valueObject/ManualStatus'
import { ManualVersion } from '../valueObject/ManualVersion'
import { ManualPublishRequirementsError } from '../errors/ManualErrors'
import { ManualCreatedDomainEvent } from '../event/ManualCreatedDomainEvent'
import { ManualUpdatedDomainEvent } from '../event/ManualUpdatedDomainEvent'
import { ManualPublishedDomainEvent } from '../event/ManualPublishedDomainEvent'
import { ManualRemovedDomainEvent } from '../event/ManualRemovedDomainEvent'
import {
	type ManualDto,
	ManualFormatEnum,
	type ManualParams,
	type ManualPrimitives,
	ManualStatusEnum,
	type ManualTypeEnum
} from './Manual.dto'

/**
 * @class Manual
 * @description Aggregate Root representing a technical manual with Markdown content and/or local PDF attachment.
 */
export class Manual extends AggregateRoot {
	constructor(
		private readonly id: ManualId,
		private title: ManualTitle,
		private slug: ManualSlug,
		private summary: ManualSummary,
		private manualType: ManualType,
		private format: ManualFormat,
		private content: ManualContent,
		private filePath: ManualFilePath,
		private originalFileName: ManualOriginalFileName,
		private fileSizeBytes: ManualFileSizeBytes,
		private mimeType: ManualMimeType,
		private documentVersion: ManualDocumentVersion,
		private status: ManualStatus,
		private readonly authorUserId: UserId,
		private updatedByUserId: UserId | null,
		private publishedAt: Date | null,
		private readonly version: ManualVersion,
		private categoryIds = new Set<CategoryId>(),
		private modelIds = new Set<ModelSeriesId>(),
		private softwareIds = new Set<SoftwareId>(),
		private operatingSystemFamilyIds = new Set<OperatingSystemFamilyId>()
	) {
		super()
	}

	static create(params: ManualParams): Manual {
		const id = ManualId.random()
		const title = new ManualTitle(params.title)
		const slug = params.slug ? new ManualSlug(params.slug) : ManualSlug.fromTitle(title.value)
		const status = new ManualStatus(params.status ?? ManualStatusEnum.DRAFT)
		const publishedAt =
			params.publishedAt !== undefined
				? params.publishedAt
				: status.value === ManualStatusEnum.PUBLISHED
					? new Date()
					: null

		const entity = new Manual(
			id,
			title,
			slug,
			new ManualSummary(params.summary ?? null),
			new ManualType(params.manualType),
			new ManualFormat(params.format),
			new ManualContent(params.content ?? null),
			new ManualFilePath(params.filePath ?? null),
			new ManualOriginalFileName(params.originalFileName ?? null),
			new ManualFileSizeBytes(params.fileSizeBytes ?? null),
			new ManualMimeType(params.mimeType ?? null),
			new ManualDocumentVersion(params.documentVersion ?? '1.0'),
			status,
			new UserId(params.authorUserId),
			params.updatedByUserId ? new UserId(params.updatedByUserId) : null,
			publishedAt,
			new ManualVersion(0),
			new Set([...new Set(params.categoryIds ?? [])].map(cId => new CategoryId(cId))),
			new Set([...new Set(params.modelIds ?? [])].map(mId => new ModelSeriesId(mId))),
			new Set([...new Set(params.softwareIds ?? [])].map(sId => new SoftwareId(sId))),
			new Set([...new Set(params.operatingSystemFamilyIds ?? [])].map(oId => new OperatingSystemFamilyId(oId)))
		)

		entity.ensureFormatAndPublishRequirements()

		entity.record(
			new ManualCreatedDomainEvent({
				aggregateId: id.value,
				title: title.value,
				slug: slug.value,
				authorUserId: params.authorUserId
			})
		)

		return entity
	}

	static fromPrimitives(primitives: ManualDto & Partial<ManualPrimitives>): Manual {
		const categoryIds: string[] = primitives.categoryIds ?? (primitives.categories ?? []).map(c => c.id)
		const modelIds: string[] = primitives.modelIds ?? (primitives.models ?? []).map(m => m.id)
		const softwareIds: string[] = primitives.softwareIds ?? (primitives.softwares ?? []).map(s => s.id)
		const osFamilyIds: string[] =
			primitives.operatingSystemFamilyIds ?? (primitives.operatingSystemFamilies ?? []).map(o => o.id)

		return new Manual(
			new ManualId(primitives.id),
			new ManualTitle(primitives.title),
			new ManualSlug(primitives.slug),
			new ManualSummary(primitives.summary ?? null),
			new ManualType(primitives.manualType),
			new ManualFormat(primitives.format),
			new ManualContent(primitives.content ?? null),
			new ManualFilePath(primitives.filePath ?? null),
			new ManualOriginalFileName(primitives.originalFileName ?? null),
			new ManualFileSizeBytes(primitives.fileSizeBytes ?? null),
			new ManualMimeType(primitives.mimeType ?? null),
			new ManualDocumentVersion(primitives.documentVersion),
			new ManualStatus(primitives.status),
			new UserId(primitives.authorUserId),
			primitives.updatedByUserId ? new UserId(primitives.updatedByUserId) : null,
			primitives.publishedAt ? new Date(primitives.publishedAt) : null,
			new ManualVersion(primitives.version ?? 0),
			new Set([...new Set(categoryIds)].map(cId => new CategoryId(cId))),
			new Set([...new Set(modelIds)].map(mId => new ModelSeriesId(mId))),
			new Set([...new Set(softwareIds)].map(sId => new SoftwareId(sId))),
			new Set([...new Set(osFamilyIds)].map(oId => new OperatingSystemFamilyId(oId)))
		)
	}

	toPrimitives(): ManualPrimitives {
		return {
			id: this.idValue,
			title: this.titleValue,
			slug: this.slugValue,
			summary: this.summaryValue,
			manualType: this.manualTypeValue,
			format: this.formatValue,
			content: this.contentValue,
			filePath: this.filePathValue,
			originalFileName: this.originalFileNameValue,
			fileSizeBytes: this.fileSizeBytesValue,
			mimeType: this.mimeTypeValue,
			documentVersion: this.documentVersionValue,
			status: this.statusValue,
			authorUserId: this.authorUserIdValue,
			updatedByUserId: this.updatedByUserIdValue,
			publishedAt: this.publishedAt,
			version: this.versionValue,
			categoryIds: this.categoryIdsValue,
			modelIds: this.modelIdsValue,
			softwareIds: this.softwareIdsValue,
			operatingSystemFamilyIds: this.operatingSystemFamilyIdsValue
		}
	}

	ensureFormatAndPublishRequirements(): void {
		if (this.statusValue !== ManualStatusEnum.PUBLISHED) {
			return
		}

		const hasContent = Boolean(this.contentValue)
		const hasPdf = Boolean(this.filePathValue)

		if (this.formatValue === ManualFormatEnum.MARKDOWN && !hasContent) {
			throw new ManualPublishRequirementsError(
				'Un manual en formato MARKDOWN requiere contenido Markdown para ser publicado.'
			)
		}

		if (this.formatValue === ManualFormatEnum.PDF && !hasPdf) {
			throw new ManualPublishRequirementsError(
				'Un manual en formato PDF requiere un archivo PDF adjunto para ser publicado.'
			)
		}

		if (this.formatValue === ManualFormatEnum.HYBRID && (!hasContent || !hasPdf)) {
			throw new ManualPublishRequirementsError(
				'Un manual en formato HYBRID requiere tanto contenido Markdown como un archivo PDF adjunto para ser publicado.'
			)
		}
	}

	updateTitle(newTitle: string): void {
		this.title = new ManualTitle(newTitle)
	}

	updateSlug(newSlug: string): void {
		this.slug = new ManualSlug(newSlug)
	}

	updateSummary(newSummary: string | null): void {
		this.summary = new ManualSummary(newSummary)
	}

	updateManualType(newType: ManualTypeEnum): void {
		this.manualType = new ManualType(newType)
	}

	updateFormat(newFormat: ManualFormatEnum): void {
		this.format = new ManualFormat(newFormat)
		this.ensureFormatAndPublishRequirements()
	}

	updateContent(newContent: string | null): void {
		this.content = new ManualContent(newContent)
		this.ensureFormatAndPublishRequirements()
	}

	updateDocumentVersion(newDocVersion: string): void {
		this.documentVersion = new ManualDocumentVersion(newDocVersion)
	}

	updateUpdatedBy(userId: string): void {
		this.updatedByUserId = new UserId(userId)
	}

	attachFile(params: { filePath: string; originalFileName: string; fileSizeBytes: number; mimeType: string }): void {
		this.filePath = new ManualFilePath(params.filePath)
		this.originalFileName = new ManualOriginalFileName(params.originalFileName)
		this.fileSizeBytes = new ManualFileSizeBytes(params.fileSizeBytes)
		this.mimeType = new ManualMimeType(params.mimeType)
	}

	clearFile(): void {
		this.filePath = new ManualFilePath(null)
		this.originalFileName = new ManualOriginalFileName(null)
		this.fileSizeBytes = new ManualFileSizeBytes(null)
		this.mimeType = new ManualMimeType(null)
		this.ensureFormatAndPublishRequirements()
	}

	publish(updatedByUserId: string): void {
		this.status = new ManualStatus(ManualStatusEnum.PUBLISHED)
		this.updatedByUserId = new UserId(updatedByUserId)
		this.publishedAt = this.publishedAt ?? new Date()
		this.ensureFormatAndPublishRequirements()
		this.record(
			new ManualPublishedDomainEvent({
				aggregateId: this.idValue,
				slug: this.slugValue,
				documentVersion: this.documentVersionValue,
				updatedByUserId
			})
		)
	}

	archive(updatedByUserId: string): void {
		this.status = new ManualStatus(ManualStatusEnum.ARCHIVED)
		this.updatedByUserId = new UserId(updatedByUserId)
	}

	setToDraft(updatedByUserId: string): void {
		this.status = new ManualStatus(ManualStatusEnum.DRAFT)
		this.updatedByUserId = new UserId(updatedByUserId)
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
			new ManualUpdatedDomainEvent({
				aggregateId: this.idValue,
				changes
			})
		)
	}

	delete(): void {
		this.record(
			new ManualRemovedDomainEvent({
				aggregateId: this.idValue,
				title: this.titleValue,
				slug: this.slugValue
			})
		)
	}

	get idValue(): Primitives<ManualId> {
		return this.id.value
	}

	get titleValue(): string {
		return this.title.value
	}

	get slugValue(): string {
		return this.slug.value
	}

	get summaryValue(): string | null {
		return this.summary.value
	}

	get manualTypeValue(): ManualTypeEnum {
		return this.manualType.value
	}

	get formatValue(): ManualFormatEnum {
		return this.format.value
	}

	get contentValue(): string | null {
		return this.content.value
	}

	get filePathValue(): string | null {
		return this.filePath.value
	}

	get originalFileNameValue(): string | null {
		return this.originalFileName.value
	}

	get fileSizeBytesValue(): number | null {
		return this.fileSizeBytes.value
	}

	get mimeTypeValue(): string | null {
		return this.mimeType.value
	}

	get documentVersionValue(): string {
		return this.documentVersion.value
	}

	get statusValue(): ManualStatusEnum {
		return this.status.value
	}

	get authorUserIdValue(): string {
		return this.authorUserId.value
	}

	get updatedByUserIdValue(): string | null {
		return this.updatedByUserId?.value ?? null
	}

	get publishedAtValue(): Date | null {
		return this.publishedAt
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
