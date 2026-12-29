import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { NumberValueObject } from '../../../../Shared/domain/value-object/NumberValueObject'

export class TicketSortOrder extends NumberValueObject {
	constructor(value: number = 0) {
		const parsed = value === undefined || value === null ? 0 : Number(value)
		super(parsed)
		if (!Number.isInteger(parsed) || parsed < 0) {
			throw new InvalidArgumentError('El campo sortOrder debe ser un entero mayor o igual a 0.')
		}
	}
}
