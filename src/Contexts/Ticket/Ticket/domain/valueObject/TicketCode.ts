import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class TicketCode extends StringValueObject {
	private static readonly PATTERN = /^TK-\d{4}-\d{5,}$/

	constructor(value: string) {
		super(String(value ?? ''))
		if (!TicketCode.PATTERN.test(this.value)) {
			throw new InvalidArgumentError(
				`El código de ticket <${value}> no tiene un formato válido (esperado TK-YYYY-00001).`
			)
		}
	}
}
