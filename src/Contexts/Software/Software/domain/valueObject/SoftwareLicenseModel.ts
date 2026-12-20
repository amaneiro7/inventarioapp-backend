import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { SoftwareLicenseModelEnum } from '../entity/Software.dto'

export class SoftwareLicenseModel extends EnumValueObject<SoftwareLicenseModelEnum> {
	constructor(value: SoftwareLicenseModelEnum) {
		super(value, Object.values(SoftwareLicenseModelEnum))
	}

	protected throwErrorForInvalidValue(value: SoftwareLicenseModelEnum): void {
		throw new InvalidArgumentError(`El modelo de licenciamiento <${value}> no es válido.`)
	}
}
