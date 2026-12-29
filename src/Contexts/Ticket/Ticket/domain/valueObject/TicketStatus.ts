import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'
import { TicketStatusEnum } from '../../../domain/TicketEnums'

const VALID_STATUSES = new Set<string>(Object.values(TicketStatusEnum))

export class TicketStatus extends StringValueObject {
	declare readonly value: TicketStatusEnum

	constructor(value: TicketStatusEnum | string) {
		const normalized = String(value ?? '')
			.trim()
			.toUpperCase()
		super(normalized)
		if (!VALID_STATUSES.has(normalized)) {
			throw new InvalidArgumentError(`Estado de ticket inválido: "${value}".`)
		}
	}
}
