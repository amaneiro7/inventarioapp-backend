import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class ManualDocumentVersion extends StringValueObject {
	private readonly MIN_LENGTH = 1
	private readonly MAX_LENGTH = 30

	constructor(readonly value: string) {
		super(value)
		this.ensureLengthIsBiggerThan(this.MIN_LENGTH, this.value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH, this.value)
	}
}
