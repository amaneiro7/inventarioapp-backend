import { randomUUID } from 'node:crypto'
import { Uuid } from '../../../../Shared/domain/value-object/Uuid'

export class TicketRoutingRuleId extends Uuid {
	static random(): TicketRoutingRuleId {
		return new TicketRoutingRuleId(randomUUID())
	}
}
