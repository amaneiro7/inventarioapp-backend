import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { NumberValueObject } from '../../../../Shared/domain/value-object/NumberValueObject'

export class KnownErrorOccurrenceCount extends NumberValueObject {
	constructor(value: number) {
		super(value)
		if (!Number.isInteger(value) || value < 0) {
			throw new InvalidArgumentError('El contador de ocurrencias debe ser un entero mayor o igual a 0.')
		}
	}
}
