import { AcceptedNullNumberValueObject } from '../../../../Shared/domain/value-object/AcceptedNullNumberValueObject'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'

export class SiteLatitude extends AcceptedNullNumberValueObject {
	private static readonly MIN = -90
	private static readonly MAX = 90

	constructor(value: number | null) {
		super(value)
		this.ensureIsValidLatitude(value)
	}

	private ensureIsValidLatitude(value: number | null): void {
		if (value === null) {
			return
		}
		if (
			typeof value !== 'number' ||
			!Number.isFinite(value) ||
			value < SiteLatitude.MIN ||
			value > SiteLatitude.MAX
		) {
			throw new InvalidArgumentError('La latitud debe ser un número finito entre -90 y 90.')
		}
	}
}
