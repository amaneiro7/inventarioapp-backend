import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { KnownErrorSeverityEnum } from '../entity/KnownError.dto'

export class KnownErrorSeverity extends EnumValueObject<KnownErrorSeverityEnum> {
	constructor(value: KnownErrorSeverityEnum) {
		super(value, Object.values(KnownErrorSeverityEnum))
	}

	protected throwErrorForInvalidValue(value: KnownErrorSeverityEnum): void {
		throw new InvalidArgumentError(`La severidad <${String(value)}> no es válida.`)
	}
}
