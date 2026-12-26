import { randomUUID } from 'node:crypto'
import { Uuid } from '../../../../Shared/domain/value-object/Uuid'

export class TicketChecklistItemId extends Uuid {
	static random(): TicketChecklistItemId {
		return new TicketChecklistItemId(randomUUID())
	}
}
