import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class TicketAreaCode extends StringValueObject {
	static readonly MIN_LENGTH = 1
	static readonly MAX_LENGTH = 30
	private static readonly PATTERN = /^[A-Z0-9_-]+$/

	constructor(value: string) {
		const normalized = String(value ?? '')
			.trim()
			.toUpperCase()
		super(normalized)
		if (this.value.length < TicketAreaCode.MIN_LENGTH) {
			throw new InvalidArgumentError('El campo code del área es obligatorio.')
		}
		if (this.value.length > TicketAreaCode.MAX_LENGTH) {
			throw new InvalidArgumentError(
				`El campo code del área no puede exceder ${TicketAreaCode.MAX_LENGTH} caracteres.`
			)
		}
		this.ensureMatchesPattern(
			TicketAreaCode.PATTERN,
			this.value,
			'El código del área solo admite letras mayúsculas, números, guión y guión bajo.'
		)
	}
}
