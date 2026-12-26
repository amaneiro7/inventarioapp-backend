import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { UnidadId } from '../../../../employee/Unidad/domain/valueObject/UnidadId'
import { TicketCategoryId } from '../valueObject/TicketCategoryId'
import { TicketAreaId } from '../valueObject/TicketAreaId'
import { TicketCategoryName } from '../valueObject/TicketCategoryName'
import { TicketSortOrder } from '../valueObject/TicketSortOrder'
import { TicketCategoryCreatedDomainEvent } from '../event/TicketCatalogEvents'
import type { CreateTicketCategoryParams, TicketCategoryDto } from './TicketCatalog.dto'

export class TicketCategory extends AggregateRoot {
	constructor(
		private readonly id: TicketCategoryId,
		private areaId: TicketAreaId,
		private name: TicketCategoryName,
		private description: string | null,
		private defaultUnidadId: UnidadId | null,
		private isActive: boolean,
		private sortOrder: TicketSortOrder,
		private version: number,
		private readonly createdAt: Date,
		private updatedAt: Date
	) {
		super()
	}

	static create(params: CreateTicketCategoryParams): TicketCategory {
		const id = TicketCategoryId.random()
		const areaId = new TicketAreaId(params.areaId)
		const name = new TicketCategoryName(params.name)
		const defaultUnidadId = params.defaultUnidadId?.trim() ? new UnidadId(params.defaultUnidadId.trim()) : null
		const sortOrder = new TicketSortOrder(params.sortOrder ?? 0)
		const now = new Date()

		const category = new TicketCategory(
			id,
			areaId,
			name,
			params.description?.trim() || null,
			defaultUnidadId,
			params.isActive ?? true,
			sortOrder,
			0,
			now,
			now
		)

		category.record(
			new TicketCategoryCreatedDomainEvent({
				aggregateId: id.value,
				areaId: areaId.value,
				name: name.value
			})
		)

		return category
	}

	static fromPrimitives(dto: TicketCategoryDto): TicketCategory {
		return new TicketCategory(
			new TicketCategoryId(dto.id),
			new TicketAreaId(dto.areaId),
			new TicketCategoryName(dto.name),
			dto.description ?? null,
			dto.defaultUnidadId ? new UnidadId(dto.defaultUnidadId) : null,
			dto.isActive,
			new TicketSortOrder(dto.sortOrder ?? 0),
			dto.version ?? 0,
			dto.createdAt ? new Date(dto.createdAt) : new Date(),
			dto.updatedAt ? new Date(dto.updatedAt) : new Date()
		)
	}

	toPrimitives(): TicketCategoryDto {
		return {
			id: this.id.value,
			areaId: this.areaId.value,
			name: this.name.value,
			description: this.description,
			defaultUnidadId: this.defaultUnidadId?.value ?? null,
			isActive: this.isActive,
			sortOrder: this.sortOrder.value,
			version: this.version,
			createdAt: this.createdAt,
			updatedAt: this.updatedAt
		}
	}
}
