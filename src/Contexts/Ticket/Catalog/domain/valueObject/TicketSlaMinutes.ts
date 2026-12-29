import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { NumberValueObject } from '../../../../Shared/domain/value-object/NumberValueObject'

export class TicketSlaMinutes extends NumberValueObject {
	constructor(value: number, fieldLabel = 'slaMinutes') {
		const parsed = Number(value)
		super(parsed)
		if (!Number.isInteger(parsed) || parsed <= 0) {
			throw new InvalidArgumentError(`El campo ${fieldLabel} debe ser un entero positivo.`)
		}
	}
}
