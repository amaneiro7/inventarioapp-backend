import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { SoftwareApprovalStatusEnum } from '../entity/Software.dto'

export class SoftwareApprovalStatus extends EnumValueObject<SoftwareApprovalStatusEnum> {
	constructor(value: SoftwareApprovalStatusEnum) {
		super(value, Object.values(SoftwareApprovalStatusEnum))
	}

	protected throwErrorForInvalidValue(value: SoftwareApprovalStatusEnum): void {
		throw new InvalidArgumentError(`El estado de aprobación <${value}> no es válido.`)
	}
}
