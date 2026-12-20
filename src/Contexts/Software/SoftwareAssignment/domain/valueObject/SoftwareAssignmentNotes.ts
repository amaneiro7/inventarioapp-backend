import { AcceptedNullStringValueObject } from '../../../../Shared/domain/value-object/AcceptedNullStringValueObject'

export class SoftwareAssignmentNotes extends AcceptedNullStringValueObject {
	private readonly MAX_LENGTH = 2000

	constructor(value: string | null) {
		super(value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH)
	}
}
