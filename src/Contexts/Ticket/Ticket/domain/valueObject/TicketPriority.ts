import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'
import { TicketPriorityEnum } from '../../../domain/TicketEnums'

const VALID_PRIORITIES = new Set<string>(Object.values(TicketPriorityEnum))

export class TicketPriority extends StringValueObject {
	declare readonly value: TicketPriorityEnum

	constructor(value: TicketPriorityEnum | string) {
		const normalized = String(value ?? '')
			.trim()
			.toUpperCase()
		super(normalized)
		if (!VALID_PRIORITIES.has(normalized)) {
			throw new InvalidArgumentError(`Prioridad de ticket inválida: "${value}".`)
		}
	}
}
