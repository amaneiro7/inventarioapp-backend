import { StringValueObject } from '../../../Shared/domain/value-object/StringValueObject'

export class TodoTitle extends StringValueObject {
	static readonly MIN_LENGTH = 2
	static readonly MAX_LENGTH = 200

	constructor(readonly value: string) {
		super(value)
		this.ensureLengthIsBiggerThan(TodoTitle.MIN_LENGTH, this.value)
		this.ensureLengthIsSmallerThan(TodoTitle.MAX_LENGTH, this.value)
	}
}
