import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class KnownErrorResolutionSteps extends StringValueObject {
	private readonly MIN_LENGTH = 5

	constructor(readonly value: string) {
		super(value)
		this.ensureLengthIsBiggerThan(this.MIN_LENGTH, this.value)
	}
}
