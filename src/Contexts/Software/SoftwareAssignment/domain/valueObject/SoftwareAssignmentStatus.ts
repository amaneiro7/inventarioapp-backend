import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { SoftwareAssignmentStatusEnum } from '../entity/SoftwareAssignment.dto'

export class SoftwareAssignmentStatus extends EnumValueObject<SoftwareAssignmentStatusEnum> {
	constructor(value: SoftwareAssignmentStatusEnum) {
		super(value, Object.values(SoftwareAssignmentStatusEnum))
	}

	protected throwErrorForInvalidValue(value: SoftwareAssignmentStatusEnum): void {
		throw new InvalidArgumentError(`El estado de asignación <${value}> no es válido.`)
	}
}
