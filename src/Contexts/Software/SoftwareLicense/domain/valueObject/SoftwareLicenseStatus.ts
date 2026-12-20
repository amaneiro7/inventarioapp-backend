import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { SoftwareLicenseStatusEnum } from '../entity/SoftwareLicense.dto'

export class SoftwareLicenseStatus extends EnumValueObject<SoftwareLicenseStatusEnum> {
	constructor(value: SoftwareLicenseStatusEnum) {
		super(value, Object.values(SoftwareLicenseStatusEnum))
	}

	protected throwErrorForInvalidValue(value: SoftwareLicenseStatusEnum): void {
		throw new InvalidArgumentError(`El estado de licencia <${value}> no es válido.`)
	}
}
