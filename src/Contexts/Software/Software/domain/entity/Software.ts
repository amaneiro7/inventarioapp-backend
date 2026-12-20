import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { type Primitives } from '../../../../Shared/domain/value-object/Primitives'
import { OperatingSystemFamilyId } from '../../../../Features/OperatingSystem/OperatingSystemFamily/domain/valueObject/OperatingSystemFamilyId'
import { SoftwareId } from '../valueObject/SoftwareId'
import { SoftwareName } from '../valueObject/SoftwareName'
import { SoftwarePublisher } from '../valueObject/SoftwarePublisher'
import { SoftwareType } from '../valueObject/SoftwareType'
import { SoftwareLicenseModel } from '../valueObject/SoftwareLicenseModel'
import { SoftwareApprovalStatus } from '../valueObject/SoftwareApprovalStatus'
import { SoftwareOfficialUrl } from '../valueObject/SoftwareOfficialUrl'
import { SoftwareDescription } from '../valueObject/SoftwareDescription'
import { SoftwareIsActive } from '../valueObject/SoftwareIsActive'
import { SoftwareVersion } from '../valueObject/SoftwareVersion'
import { SoftwareCreatedDomainEvent } from '../event/SoftwareCreatedDomainEvent'
import { SoftwareUpdatedDomainEvent } from '../event/SoftwareUpdatedDomainEvent'
import { SoftwareRemovedDomainEvent } from '../event/SoftwareRemovedDomainEvent'
import {
	type SoftwareApprovalStatusEnum,
	type SoftwareDto,
	type SoftwareLicenseModelEnum,
	type SoftwareParams,
	type SoftwarePrimitives,
	type SoftwareTypeEnum
} from './Software.dto'

/**
 * @class Software
 * @description Aggregate Root representing a software catalog item and its OS compatibility.
 */
export class Software extends AggregateRoot {
	constructor(
		private readonly id: SoftwareId,
		private name: SoftwareName,
		private publisher: SoftwarePublisher,
		private softwareType: SoftwareType,
		private licenseModel: SoftwareLicenseModel,
		private approvalStatus: SoftwareApprovalStatus,
		private officialUrl: SoftwareOfficialUrl,
		private description: SoftwareDescription,
		private isActive: SoftwareIsActive,
		private readonly version: SoftwareVersion,
		private compatibleOsFamilies = new Set<OperatingSystemFamilyId>()
	) {
		super()
	}

	static create(params: SoftwareParams): Software {
		const id = SoftwareId.random()
		const name = new SoftwareName(params.name)
		const osFamilies = new Set(
			[...new Set(params.compatibleOsFamilies ?? [])].map(osId => new OperatingSystemFamilyId(osId))
		)

		const entity = new Software(
			id,
			name,
			new SoftwarePublisher(params.publisher),
			new SoftwareType(params.softwareType),
			new SoftwareLicenseModel(params.licenseModel),
			new SoftwareApprovalStatus(params.approvalStatus),
			new SoftwareOfficialUrl(params.officialUrl ?? null),
			new SoftwareDescription(params.description ?? null),
			new SoftwareIsActive(params.isActive ?? true),
			new SoftwareVersion(0),
			osFamilies
		)

		entity.record(
			new SoftwareCreatedDomainEvent({
				aggregateId: id.value,
				name: name.value
			})
		)

		return entity
	}

	static fromPrimitives(primitives: SoftwareDto): Software {
		const osFamilies = new Set(
			(primitives.compatibleOsFamilies ?? []).map(
				os => new OperatingSystemFamilyId(typeof os === 'string' ? os : os.id)
			)
		)

		return new Software(
			new SoftwareId(primitives.id),
			new SoftwareName(primitives.name),
			new SoftwarePublisher(primitives.publisher),
			new SoftwareType(primitives.softwareType),
			new SoftwareLicenseModel(primitives.licenseModel),
			new SoftwareApprovalStatus(primitives.approvalStatus),
			new SoftwareOfficialUrl(primitives.officialUrl ?? null),
			new SoftwareDescription(primitives.description ?? null),
			new SoftwareIsActive(primitives.isActive),
			new SoftwareVersion(primitives.version ?? 0),
			osFamilies
		)
	}

	toPrimitives(): SoftwarePrimitives {
		return {
			id: this.idValue,
			name: this.nameValue,
			publisher: this.publisherValue,
			softwareType: this.softwareTypeValue,
			licenseModel: this.licenseModelValue,
			approvalStatus: this.approvalStatusValue,
			officialUrl: this.officialUrlValue,
			description: this.descriptionValue,
			isActive: this.isActiveValue,
			version: this.versionValue,
			compatibleOsFamilies: this.compatibleOsFamiliesValue
		}
	}

	updateName(newName: Primitives<SoftwareName>): void {
		this.name = new SoftwareName(newName)
	}

	updatePublisher(newPublisher: Primitives<SoftwarePublisher>): void {
		this.publisher = new SoftwarePublisher(newPublisher)
	}

	updateSoftwareType(newType: SoftwareTypeEnum): void {
		this.softwareType = new SoftwareType(newType)
	}

	updateLicenseModel(newModel: SoftwareLicenseModelEnum): void {
		this.licenseModel = new SoftwareLicenseModel(newModel)
	}

	updateApprovalStatus(newStatus: SoftwareApprovalStatusEnum): void {
		this.approvalStatus = new SoftwareApprovalStatus(newStatus)
	}

	updateOfficialUrl(newUrl: string | null): void {
		this.officialUrl = new SoftwareOfficialUrl(newUrl)
	}

	updateDescription(newDescription: string | null): void {
		this.description = new SoftwareDescription(newDescription)
	}

	updateIsActive(isActive: boolean): void {
		this.isActive = new SoftwareIsActive(isActive)
	}

	updateCompatibleOsFamilies(familyIds: string[]): void {
		this.compatibleOsFamilies = new Set([...new Set(familyIds)].map(id => new OperatingSystemFamilyId(id)))
	}

	registerUpdateEvent(changes: Array<{ field: string; oldValue: unknown; newValue: unknown }>): void {
		this.record(
			new SoftwareUpdatedDomainEvent({
				aggregateId: this.idValue,
				changes
			})
		)
	}

	delete(): void {
		this.record(
			new SoftwareRemovedDomainEvent({
				aggregateId: this.idValue,
				name: this.nameValue
			})
		)
	}

	get idValue(): Primitives<SoftwareId> {
		return this.id.value
	}

	get nameValue(): Primitives<SoftwareName> {
		return this.name.value
	}

	get publisherValue(): Primitives<SoftwarePublisher> {
		return this.publisher.value
	}

	get softwareTypeValue(): SoftwareTypeEnum {
		return this.softwareType.value
	}

	get licenseModelValue(): SoftwareLicenseModelEnum {
		return this.licenseModel.value
	}

	get approvalStatusValue(): SoftwareApprovalStatusEnum {
		return this.approvalStatus.value
	}

	get officialUrlValue(): string | null {
		return this.officialUrl.value
	}

	get descriptionValue(): string | null {
		return this.description.value
	}

	get isActiveValue(): boolean {
		return this.isActive.value
	}

	get versionValue(): number {
		return this.version.value
	}

	get compatibleOsFamiliesValue(): string[] {
		return Array.from(this.compatibleOsFamilies).map(os => os.value)
	}
}
