import { randomUUID } from 'node:crypto'
import { Uuid } from '../../../../Shared/domain/value-object/Uuid'

export class TicketApprovalId extends Uuid {
	static random(): TicketApprovalId {
		return new TicketApprovalId(randomUUID())
	}
}
