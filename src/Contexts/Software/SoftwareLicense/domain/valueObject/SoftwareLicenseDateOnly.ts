import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { AcceptedNullStringValueObject } from '../../../../Shared/domain/value-object/AcceptedNullStringValueObject'

const ISO_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/

export class SoftwareLicenseDateOnly extends AcceptedNullStringValueObject {
	constructor(value: string | null) {
		super(value)
		if (this.value !== null) {
			this.ensureMatchesPattern(
				ISO_DATE_REGEX,
				`La fecha <${this.value}> para <${this.constructor.name}> debe tener formato YYYY-MM-DD.`
			)
			const parsed = new Date(`${this.value}T00:00:00Z`)
			if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== this.value) {
				throw new InvalidArgumentError(`La fecha <${this.value}> no es una fecha de calendario válida.`)
			}
		}
	}
}
