import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class SoftwareProfileName extends StringValueObject {
	static readonly MIN_LENGTH = 2
	static readonly MAX_LENGTH = 150

	constructor(readonly value: string) {
		super(value)
		this.ensureLengthIsBiggerThan(SoftwareProfileName.MIN_LENGTH, this.value)
		this.ensureLengthIsSmallerThan(SoftwareProfileName.MAX_LENGTH, this.value)
	}
}
