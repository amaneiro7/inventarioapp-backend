import { randomUUID } from 'node:crypto'
import { Uuid } from '../../../../Shared/domain/value-object/Uuid'

export class TicketAreaId extends Uuid {
	static random(): TicketAreaId {
		return new TicketAreaId(randomUUID())
	}
}
