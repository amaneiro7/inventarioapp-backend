import { randomUUID } from 'node:crypto'
import { Uuid } from '../../../../Shared/domain/value-object/Uuid'

export class TicketId extends Uuid {
	static random(): TicketId {
		return new TicketId(randomUUID())
	}
}
