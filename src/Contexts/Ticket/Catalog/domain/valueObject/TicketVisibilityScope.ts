import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'
import { TicketVisibilityScopeEnum } from '../../../domain/TicketEnums'

const VALID_SCOPES = new Set<string>(Object.values(TicketVisibilityScopeEnum))

export class TicketVisibilityScope extends StringValueObject {
	declare readonly value: TicketVisibilityScopeEnum

	constructor(value: TicketVisibilityScopeEnum | string) {
		const normalized = String(value ?? '')
			.trim()
			.toUpperCase()
		super(normalized)
		if (!VALID_SCOPES.has(normalized)) {
			throw new InvalidArgumentError(
				`Valor inválido para visibilityScope: <${value}>. Valores permitidos: ${Array.from(VALID_SCOPES).join(', ')}.`
			)
		}
	}
}
