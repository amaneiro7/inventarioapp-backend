import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class TicketTitle extends StringValueObject {
	static readonly MIN_LENGTH = 3
	static readonly MAX_LENGTH = 200

	constructor(value: string) {
		super(String(value ?? ''))
		if (this.value.length < TicketTitle.MIN_LENGTH || this.value.length > TicketTitle.MAX_LENGTH) {
			throw new InvalidArgumentError(
				`El título del ticket debe tener entre ${TicketTitle.MIN_LENGTH} y ${TicketTitle.MAX_LENGTH} caracteres.`
			)
		}
	}
}
