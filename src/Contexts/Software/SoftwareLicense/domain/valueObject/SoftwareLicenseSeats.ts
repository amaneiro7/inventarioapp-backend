import { AcceptedNullNumberValueObject } from '../../../../Shared/domain/value-object/AcceptedNullNumberValueObject'

export class SoftwareLicenseSeats extends AcceptedNullNumberValueObject {
	constructor(value: number | null) {
		super(value)
		this.ensureIsInteger()
		this.ensureIsPositive()
	}
}
