import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class TicketCategoryName extends StringValueObject {
	static readonly MIN_LENGTH = 1
	static readonly MAX_LENGTH = 120

	constructor(readonly value: string) {
		super(String(value ?? ''))
		if (this.value.length < TicketCategoryName.MIN_LENGTH) {
			throw new InvalidArgumentError('El campo name de la categoría es obligatorio.')
		}
		if (this.value.length > TicketCategoryName.MAX_LENGTH) {
			throw new InvalidArgumentError(
				`El campo name de la categoría no puede exceder ${TicketCategoryName.MAX_LENGTH} caracteres.`
			)
		}
	}
}
