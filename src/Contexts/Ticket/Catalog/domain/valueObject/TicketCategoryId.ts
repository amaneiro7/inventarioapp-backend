import { randomUUID } from 'node:crypto'
import { Uuid } from '../../../../Shared/domain/value-object/Uuid'

export class TicketCategoryId extends Uuid {
	static random(): TicketCategoryId {
		return new TicketCategoryId(randomUUID())
	}
}
