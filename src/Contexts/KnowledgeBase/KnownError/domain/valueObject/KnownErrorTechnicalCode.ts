import { AcceptedNullStringValueObject } from '../../../../Shared/domain/value-object/AcceptedNullStringValueObject'

export class KnownErrorTechnicalCode extends AcceptedNullStringValueObject {
	private readonly MAX_LENGTH = 100

	constructor(value: string | null) {
		super(value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH)
	}
}
