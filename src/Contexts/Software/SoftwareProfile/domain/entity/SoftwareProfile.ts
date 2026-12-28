import { randomUUID } from 'node:crypto'
import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { CargoId } from '../../../../employee/Cargo/domain/valueObject/CargoId'
import { CategoryId } from '../../../../Category/Category/domain/valueObject/CategoryId'
import { SoftwareId } from '../../../Software/domain/valueObject/SoftwareId'
import { SoftwareLicenseId } from '../../../SoftwareLicense/domain/valueObject/SoftwareLicenseId'
import { SoftwareProfileId } from '../valueObject/SoftwareProfileId'
import { SoftwareProfileName } from '../valueObject/SoftwareProfileName'
import { SoftwareProfileDescription } from '../valueObject/SoftwareProfileDescription'
import { SoftwareProfileIsBaseDefault } from '../valueObject/SoftwareProfileIsBaseDefault'
import { SoftwareProfileIsActive } from '../valueObject/SoftwareProfileIsActive'
import {
	SoftwareProfileCreatedDomainEvent,
	SoftwareProfileRemovedDomainEvent,
	SoftwareProfileUpdatedDomainEvent,
	type SoftwareProfileFieldChange
} from '../event/SoftwareProfileEvents'
import {
	type SoftwareProfileDto,
	type SoftwareProfileItemInput,
	type SoftwareProfileItemPrimitives,
	type SoftwareProfileParams,
	type SoftwareProfilePrimitives
} from './SoftwareProfile.dto'

function normalizeItems(profileId: string, items: SoftwareProfileItemInput[]): SoftwareProfileItemPrimitives[] {
	if (!items || items.length === 0) {
		throw new InvalidArgumentError('El perfil de software debe incluir al menos un software.')
	}
	const seenSoftwareIds = new Set<string>()
	const normalized: SoftwareProfileItemPrimitives[] = []

	for (const item of items) {
		const softwareId = new SoftwareId(item.softwareId).value
		if (seenSoftwareIds.has(softwareId)) {
			throw new InvalidArgumentError(`El software '${softwareId}' está repetido en el perfil.`)
		}
		seenSoftwareIds.add(softwareId)

		const defaultLicenseId = item.defaultLicenseId ? new SoftwareLicenseId(item.defaultLicenseId).value : null
		normalized.push({
			id: randomUUID(),
			profileId,
			softwareId,
			defaultLicenseId,
			isRequired: item.isRequired ?? true,
			notes: item.notes ?? null
		})
	}

	return normalized
}

export class SoftwareProfile extends AggregateRoot {
	constructor(
		private readonly id: SoftwareProfileId,
		private name: SoftwareProfileName,
		private description: SoftwareProfileDescription,
		private isBaseDefault: SoftwareProfileIsBaseDefault,
		private isActive: SoftwareProfileIsActive,
		private readonly version: number,
		private items: SoftwareProfileItemPrimitives[],
		private cargoIds: string[],
		private categoryIds: string[]
	) {
		super()
	}

	static create(params: SoftwareProfileParams): SoftwareProfile {
		const id = SoftwareProfileId.random()
		const name = new SoftwareProfileName(params.name)
		const normalizedCargoIds = [...new Set(params.cargoIds ?? [])].map(c => new CargoId(c).value)
		const normalizedCategoryIds = [...new Set(params.categoryIds ?? [])].map(c => new CategoryId(c).value)
		const items = normalizeItems(id.value, params.items)

		const entity = new SoftwareProfile(
			id,
			name,
			new SoftwareProfileDescription(params.description ?? null),
			new SoftwareProfileIsBaseDefault(params.isBaseDefault ?? false),
			new SoftwareProfileIsActive(params.isActive ?? true),
			0,
			items,
			normalizedCargoIds,
			normalizedCategoryIds
		)

		entity.record(
			new SoftwareProfileCreatedDomainEvent({
				aggregateId: id.value,
				name: name.value
			})
		)

		return entity
	}

	static fromPrimitives(dto: SoftwareProfileDto): SoftwareProfile {
		const cargoIds = (dto.cargos ?? []).map(c => c.id)
		const categoryIds = (dto.categories ?? []).map(c => c.id)
		const items: SoftwareProfileItemPrimitives[] = (dto.items ?? []).map(item => ({
			id: item.id,
			profileId: dto.id,
			softwareId: item.softwareId,
			defaultLicenseId: item.defaultLicenseId ?? null,
			isRequired: item.isRequired ?? true,
			notes: item.notes ?? null
		}))

		return new SoftwareProfile(
			new SoftwareProfileId(dto.id),
			new SoftwareProfileName(dto.name),
			new SoftwareProfileDescription(dto.description ?? null),
			new SoftwareProfileIsBaseDefault(dto.isBaseDefault),
			new SoftwareProfileIsActive(dto.isActive),
			dto.version ?? 0,
			items,
			cargoIds,
			categoryIds
		)
	}

	toPrimitives(): SoftwareProfilePrimitives {
		return {
			id: this.id.value,
			name: this.name.value,
			description: this.description.value,
			isBaseDefault: this.isBaseDefault.value,
			isActive: this.isActive.value,
			version: this.version,
			items: this.items,
			cargoIds: this.cargoIds,
			categoryIds: this.categoryIds
		}
	}

	get idValue(): string {
		return this.id.value
	}
	get nameValue(): string {
		return this.name.value
	}
	get descriptionValue(): string | null {
		return this.description.value
	}
	get isBaseDefaultValue(): boolean {
		return this.isBaseDefault.value
	}
	get isActiveValue(): boolean {
		return this.isActive.value
	}
	get versionValue(): number {
		return this.version
	}
	get cargoIdsValue(): string[] {
		return this.cargoIds
	}
	get categoryIdsValue(): string[] {
		return this.categoryIds
	}
	get itemsValue(): SoftwareProfileItemPrimitives[] {
		return this.items
	}

	update(params: Partial<SoftwareProfileParams>): SoftwareProfileFieldChange[] {
		const changes: SoftwareProfileFieldChange[] = []

		if (params.name !== undefined && params.name.trim() !== this.name.value) {
			changes.push({ field: 'name', oldValue: this.name.value, newValue: params.name.trim() })
			this.name = new SoftwareProfileName(params.name)
		}
		if (params.description !== undefined && (params.description ?? null) !== this.description.value) {
			changes.push({
				field: 'description',
				oldValue: this.description.value,
				newValue: params.description ?? null
			})
			this.description = new SoftwareProfileDescription(params.description ?? null)
		}
		if (params.isBaseDefault !== undefined && params.isBaseDefault !== this.isBaseDefault.value) {
			changes.push({
				field: 'isBaseDefault',
				oldValue: this.isBaseDefault.value,
				newValue: params.isBaseDefault
			})
			this.isBaseDefault = new SoftwareProfileIsBaseDefault(params.isBaseDefault)
		}
		if (params.isActive !== undefined && params.isActive !== this.isActive.value) {
			changes.push({ field: 'isActive', oldValue: this.isActive.value, newValue: params.isActive })
			this.isActive = new SoftwareProfileIsActive(params.isActive)
		}
		if (params.cargoIds !== undefined) {
			const nextCargos = [...new Set(params.cargoIds)].map(c => new CargoId(c).value)
			if (JSON.stringify([...nextCargos].sort()) !== JSON.stringify([...this.cargoIds].sort())) {
				changes.push({ field: 'cargoIds', oldValue: this.cargoIds, newValue: nextCargos })
				this.cargoIds = nextCargos
			}
		}
		if (params.categoryIds !== undefined) {
			const nextCategories = [...new Set(params.categoryIds)].map(c => new CategoryId(c).value)
			if (JSON.stringify([...nextCategories].sort()) !== JSON.stringify([...this.categoryIds].sort())) {
				changes.push({ field: 'categoryIds', oldValue: this.categoryIds, newValue: nextCategories })
				this.categoryIds = nextCategories
			}
		}
		if (params.items !== undefined) {
			const nextItems = normalizeItems(this.id.value, params.items)
			changes.push({
				field: 'items',
				oldValue: this.items.map(i => i.softwareId),
				newValue: nextItems.map(i => i.softwareId)
			})
			this.items = nextItems
		}

		if (changes.length > 0) {
			this.record(
				new SoftwareProfileUpdatedDomainEvent({
					aggregateId: this.id.value,
					changes
				})
			)
		}

		return changes
	}

	delete(): void {
		this.record(
			new SoftwareProfileRemovedDomainEvent({
				aggregateId: this.id.value,
				name: this.name.value
			})
		)
	}
}
