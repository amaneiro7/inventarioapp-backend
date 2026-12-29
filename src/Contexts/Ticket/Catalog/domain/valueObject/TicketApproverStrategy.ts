import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { AcceptedNullStringValueObject } from '../../../../Shared/domain/value-object/AcceptedNullStringValueObject'
import { TicketApproverStrategyEnum } from '../../../domain/TicketEnums'

const VALID_STRATEGIES = new Set<string>(Object.values(TicketApproverStrategyEnum))

export class TicketApproverStrategy extends AcceptedNullStringValueObject {
	declare readonly value: TicketApproverStrategyEnum | null

	constructor(value: TicketApproverStrategyEnum | string | null) {
		const normalized =
			value === null || value === undefined || String(value).trim() === ''
				? null
				: String(value).trim().toUpperCase()
		super(normalized)
		if (normalized !== null && !VALID_STRATEGIES.has(normalized)) {
			throw new InvalidArgumentError(
				`Valor inválido para approverStrategy: <${value}>. Valores permitidos: ${Array.from(VALID_STRATEGIES).join(', ')}.`
			)
		}
	}
}
