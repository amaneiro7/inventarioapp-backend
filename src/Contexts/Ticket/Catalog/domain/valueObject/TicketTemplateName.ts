import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class TicketTemplateName extends StringValueObject {
	static readonly MIN_LENGTH = 1
	static readonly MAX_LENGTH = 150

	constructor(readonly value: string) {
		super(String(value ?? ''))
		if (this.value.length < TicketTemplateName.MIN_LENGTH) {
			throw new InvalidArgumentError('El campo name de la plantilla es obligatorio.')
		}
		if (this.value.length > TicketTemplateName.MAX_LENGTH) {
			throw new InvalidArgumentError(
				`El campo name de la plantilla no puede exceder ${TicketTemplateName.MAX_LENGTH} caracteres.`
			)
		}
	}
}
