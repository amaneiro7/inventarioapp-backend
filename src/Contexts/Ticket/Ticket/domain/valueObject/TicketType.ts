import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'
import { TicketTypeEnum } from '../../../domain/TicketEnums'

const VALID_TYPES = new Set<string>(Object.values(TicketTypeEnum))

export class TicketType extends StringValueObject {
	declare readonly value: TicketTypeEnum

	constructor(value: TicketTypeEnum | string) {
		const normalized = String(value ?? '')
			.trim()
			.toUpperCase()
		super(normalized)
		if (!VALID_TYPES.has(normalized)) {
			throw new InvalidArgumentError(`Tipo de ticket inválido: "${value}".`)
		}
	}
}
