import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { KnownErrorStatusEnum } from '../entity/KnownError.dto'

export class KnownErrorStatus extends EnumValueObject<KnownErrorStatusEnum> {
	constructor(value: KnownErrorStatusEnum) {
		super(value, Object.values(KnownErrorStatusEnum))
	}

	protected throwErrorForInvalidValue(value: KnownErrorStatusEnum): void {
		throw new InvalidArgumentError(`El estado del error conocido <${String(value)}> no es válido.`)
	}
}
