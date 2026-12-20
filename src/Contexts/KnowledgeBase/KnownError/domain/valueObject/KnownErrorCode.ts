import { StringValueObject } from '../../../../Shared/domain/value-object/StringValueObject'

export class KnownErrorCode extends StringValueObject {
	private readonly MIN_LENGTH = 2
	private readonly MAX_LENGTH = 50

	constructor(value: string) {
		const normalized = value.trim().toUpperCase()
		super(normalized)
		this.ensureLengthIsBiggerThan(this.MIN_LENGTH, this.value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH, this.value)
		this.ensureMatchesPattern(
			/^[A-Z0-9][A-Z0-9_-]*$/,
			this.value,
			'El código del error conocido solo puede contener letras mayúsculas, números, guiones y guiones bajos.'
		)
	}
}
