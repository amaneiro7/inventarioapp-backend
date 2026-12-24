import { AcceptedNullStringValueObject } from '../../../../Shared/domain/value-object/AcceptedNullStringValueObject'

export class SoftwareProfileDescription extends AcceptedNullStringValueObject {
	static readonly MAX_LENGTH = 2000

	constructor(readonly value: string | null) {
		super(value)
		this.ensureLengthIsSmallerThan(SoftwareProfileDescription.MAX_LENGTH)
	}
}
