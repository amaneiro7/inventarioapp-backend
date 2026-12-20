import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class KnownErrorTitle extends StringValueObject {
	private readonly MIN_LENGTH = 3
	private readonly MAX_LENGTH = 200

	constructor(readonly value: string) {
		super(value)
		this.ensureLengthIsBiggerThan(this.MIN_LENGTH, this.value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH, this.value)
	}
}
