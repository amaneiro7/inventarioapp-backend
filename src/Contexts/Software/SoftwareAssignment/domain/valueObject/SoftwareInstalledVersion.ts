import { AcceptedNullStringValueObject } from '../../../../Shared/domain/value-object/AcceptedNullStringValueObject'

export class SoftwareInstalledVersion extends AcceptedNullStringValueObject {
	private readonly MAX_LENGTH = 80

	constructor(value: string | null) {
		super(value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH)
	}
}
