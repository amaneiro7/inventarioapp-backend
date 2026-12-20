import { StringValueObject } from '../../../Shared/domain/value-object/StringValueObject'

export class HistoryEntityId extends StringValueObject {
	private readonly MIN_LENGTH = 1
	private readonly MAX_LENGTH = 255

	constructor(readonly value: string) {
		super(value)
		this.ensureLengthIsBiggerThan(this.MIN_LENGTH, this.value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH, this.value)
	}
}
