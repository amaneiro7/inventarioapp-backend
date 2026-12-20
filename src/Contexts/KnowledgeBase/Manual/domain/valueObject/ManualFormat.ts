import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { ManualFormatEnum } from '../entity/Manual.dto'

export class ManualFormat extends EnumValueObject<ManualFormatEnum> {
	constructor(value: ManualFormatEnum) {
		super(value, Object.values(ManualFormatEnum))
	}

	protected throwErrorForInvalidValue(value: ManualFormatEnum): void {
		throw new InvalidArgumentError(`El formato de manual <${String(value)}> no es válido.`)
	}
}
