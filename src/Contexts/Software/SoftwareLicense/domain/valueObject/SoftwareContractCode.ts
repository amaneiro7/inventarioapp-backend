import { AcceptedNullStringValueObject } from '../../../../Shared/domain/value-object/AcceptedNullStringValueObject'

export class SoftwareContractCode extends AcceptedNullStringValueObject {
	private readonly MAX_LENGTH = 120

	constructor(value: string | null) {
		super(value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH)
	}
}
