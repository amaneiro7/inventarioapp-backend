import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class TicketDescription extends StringValueObject {
	static readonly MIN_LENGTH = 1
	static readonly MAX_LENGTH = 20_000

	constructor(value: string) {
		super(String(value ?? ''))
		if (this.value.length < TicketDescription.MIN_LENGTH) {
			throw new InvalidArgumentError('La descripción del ticket es obligatoria.')
		}
		if (this.value.length > TicketDescription.MAX_LENGTH) {
			throw new InvalidArgumentError(
				`La descripción del ticket no puede exceder ${TicketDescription.MAX_LENGTH} caracteres.`
			)
		}
	}
}
