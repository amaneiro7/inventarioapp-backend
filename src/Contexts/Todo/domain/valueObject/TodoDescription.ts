import { StringValueObject } from '../../../Shared/domain/value-object/StringValueObject'

export class TodoDescription extends StringValueObject {
	static readonly MAX_LENGTH = 5000

	constructor(readonly value: string) {
		super(value ?? '')
		this.ensureLengthIsSmallerThan(TodoDescription.MAX_LENGTH, this.value)
	}
}
