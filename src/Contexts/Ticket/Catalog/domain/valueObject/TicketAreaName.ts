import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class TicketAreaName extends StringValueObject {
	static readonly MIN_LENGTH = 1
	static readonly MAX_LENGTH = 120

	constructor(readonly value: string) {
		super(String(value ?? ''))
		if (this.value.length < TicketAreaName.MIN_LENGTH) {
			throw new InvalidArgumentError('El campo name del área es obligatorio.')
		}
		if (this.value.length > TicketAreaName.MAX_LENGTH) {
			throw new InvalidArgumentError(
				`El campo name del área no puede exceder ${TicketAreaName.MAX_LENGTH} caracteres.`
			)
		}
	}
}
