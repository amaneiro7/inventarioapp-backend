import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { ManualTypeEnum } from '../entity/Manual.dto'

export class ManualType extends EnumValueObject<ManualTypeEnum> {
	constructor(value: ManualTypeEnum) {
		super(value, Object.values(ManualTypeEnum))
	}

	protected throwErrorForInvalidValue(value: ManualTypeEnum): void {
		throw new InvalidArgumentError(`El tipo de manual <${String(value)}> no es válido.`)
	}
}
