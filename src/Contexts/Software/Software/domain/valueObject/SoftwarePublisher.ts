import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class SoftwarePublisher extends StringValueObject {
	private readonly MIN_LENGTH = 2
	private readonly MAX_LENGTH = 120

	constructor(readonly value: string) {
		super(value)
		this.ensureLengthIsBiggerThan(this.MIN_LENGTH, this.value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH, this.value)
	}
}
