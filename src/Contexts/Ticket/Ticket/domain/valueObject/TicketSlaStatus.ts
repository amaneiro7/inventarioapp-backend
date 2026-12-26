import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'
import { TicketSlaStatusEnum } from '../../../domain/TicketEnums'

const VALID_SLA_STATUSES = new Set<string>(Object.values(TicketSlaStatusEnum))

export class TicketSlaStatus extends StringValueObject {
	declare readonly value: TicketSlaStatusEnum

	constructor(value: TicketSlaStatusEnum | string) {
		const normalized = String(value ?? '')
			.trim()
			.toUpperCase()
		super(normalized)
		if (!VALID_SLA_STATUSES.has(normalized)) {
			throw new InvalidArgumentError(`Estado de SLA inválido: "${value}".`)
		}
	}
}
