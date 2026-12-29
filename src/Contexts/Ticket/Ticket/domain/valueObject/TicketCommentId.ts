import { randomUUID } from 'node:crypto'
import { Uuid } from '../../../../Shared/domain/value-object/Uuid'

export class TicketCommentId extends Uuid {
	static random(): TicketCommentId {
		return new TicketCommentId(randomUUID())
	}
}
