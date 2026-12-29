import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class TicketCommentBody extends StringValueObject {
	static readonly MIN_LENGTH = 1
	static readonly MAX_LENGTH = 10_000

	constructor(value: string) {
		super(String(value ?? ''))
		if (this.value.length < TicketCommentBody.MIN_LENGTH) {
			throw new InvalidArgumentError('El comentario no puede estar vacío.')
		}
		if (this.value.length > TicketCommentBody.MAX_LENGTH) {
			throw new InvalidArgumentError(`El comentario no puede exceder ${TicketCommentBody.MAX_LENGTH} caracteres.`)
		}
	}
}
