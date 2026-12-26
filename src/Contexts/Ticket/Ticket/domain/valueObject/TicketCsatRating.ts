import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { NumberValueObject } from '../../../../Shared/domain/value-object/NumberValueObject'

export class TicketCsatRating extends NumberValueObject {
	static readonly MIN = 1
	static readonly MAX = 5

	constructor(value: number) {
		super(value)
		if (!Number.isInteger(value) || value < TicketCsatRating.MIN || value > TicketCsatRating.MAX) {
			throw new InvalidArgumentError('La calificación debe ser un número entero entre 1 y 5.')
		}
	}
}
