import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { TicketAreaId } from '../valueObject/TicketAreaId'
import { TicketAreaName } from '../valueObject/TicketAreaName'
import { TicketAreaCode } from '../valueObject/TicketAreaCode'
import { TicketSortOrder } from '../valueObject/TicketSortOrder'
import { TicketAreaCreatedDomainEvent } from '../event/TicketCatalogEvents'
import type { CreateTicketAreaParams, TicketAreaDto } from './TicketCatalog.dto'

export class TicketArea extends AggregateRoot {
	constructor(
		private readonly id: TicketAreaId,
		private name: TicketAreaName,
		private code: TicketAreaCode,
		private description: string | null,
		private icon: string | null,
		private isActive: boolean,
		private sortOrder: TicketSortOrder,
		private version: number,
		private readonly createdAt: Date,
		private updatedAt: Date
	) {
		super()
	}

	static create(params: CreateTicketAreaParams): TicketArea {
		const id = TicketAreaId.random()
		const name = new TicketAreaName(params.name)
		const code = new TicketAreaCode(params.code)
		const sortOrder = new TicketSortOrder(params.sortOrder ?? 0)
		const now = new Date()

		const area = new TicketArea(
			id,
			name,
			code,
			params.description?.trim() || null,
			params.icon?.trim() || null,
			params.isActive ?? true,
			sortOrder,
			0,
			now,
			now
		)

		area.record(
			new TicketAreaCreatedDomainEvent({
				aggregateId: id.value,
				name: name.value,
				code: code.value
			})
		)

		return area
	}

	static fromPrimitives(dto: TicketAreaDto): TicketArea {
		return new TicketArea(
			new TicketAreaId(dto.id),
			new TicketAreaName(dto.name),
			new TicketAreaCode(dto.code),
			dto.description ?? null,
			dto.icon ?? null,
			dto.isActive,
			new TicketSortOrder(dto.sortOrder ?? 0),
			dto.version ?? 0,
			dto.createdAt ? new Date(dto.createdAt) : new Date(),
			dto.updatedAt ? new Date(dto.updatedAt) : new Date()
		)
	}

	toPrimitives(): TicketAreaDto {
		return {
			id: this.id.value,
			name: this.name.value,
			code: this.code.value,
			description: this.description,
			icon: this.icon,
			isActive: this.isActive,
			sortOrder: this.sortOrder.value,
			version: this.version,
			createdAt: this.createdAt,
			updatedAt: this.updatedAt
		}
	}
}
