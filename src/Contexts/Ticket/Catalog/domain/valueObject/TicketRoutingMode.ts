import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'
import { TicketRoutingModeEnum } from '../../../domain/TicketEnums'

const VALID_MODES = new Set<string>(Object.values(TicketRoutingModeEnum))

export class TicketRoutingMode extends StringValueObject {
	declare readonly value: TicketRoutingModeEnum

	constructor(value: TicketRoutingModeEnum | string) {
		const normalized = String(value ?? '')
			.trim()
			.toUpperCase()
		super(normalized)
		if (!VALID_MODES.has(normalized)) {
			throw new InvalidArgumentError(
				`Valor inválido para routingMode: <${value}>. Valores permitidos: ${Array.from(VALID_MODES).join(', ')}.`
			)
		}
	}
}
