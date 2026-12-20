import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { SoftwareTypeEnum } from '../entity/Software.dto'

export class SoftwareType extends EnumValueObject<SoftwareTypeEnum> {
	constructor(value: SoftwareTypeEnum) {
		super(value, Object.values(SoftwareTypeEnum))
	}

	protected throwErrorForInvalidValue(value: SoftwareTypeEnum): void {
		throw new InvalidArgumentError(`El tipo de software <${value}> no es válido.`)
	}
}
