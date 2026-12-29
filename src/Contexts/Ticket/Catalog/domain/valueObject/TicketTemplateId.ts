import { randomUUID } from 'node:crypto'
import { Uuid } from '../../../../Shared/domain/value-object/Uuid'

export class TicketTemplateId extends Uuid {
	static random(): TicketTemplateId {
		return new TicketTemplateId(randomUUID())
	}
}
