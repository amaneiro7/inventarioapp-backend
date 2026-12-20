import { AcceptedNullStringValueObject } from '../../../../Shared/domain/value-object/AcceptedNullStringValueObject'

export class ManualFilePath extends AcceptedNullStringValueObject {
	private readonly MAX_LENGTH = 500

	constructor(value: string | null) {
		super(value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH)
	}
}
