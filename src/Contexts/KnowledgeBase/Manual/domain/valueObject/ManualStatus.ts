import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { ManualStatusEnum } from '../entity/Manual.dto'

export class ManualStatus extends EnumValueObject<ManualStatusEnum> {
	constructor(value: ManualStatusEnum) {
		super(value, Object.values(ManualStatusEnum))
	}

	protected throwErrorForInvalidValue(value: ManualStatusEnum): void {
		throw new InvalidArgumentError(`El estado del manual <${String(value)}> no es válido.`)
	}
}
