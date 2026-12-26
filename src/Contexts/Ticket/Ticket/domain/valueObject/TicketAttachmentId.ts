import { randomUUID } from 'node:crypto'
import { Uuid } from '../../../../Shared/domain/value-object/Uuid'

export class TicketAttachmentId extends Uuid {
	static random(): TicketAttachmentId {
		return new TicketAttachmentId(randomUUID())
	}
}
