import { AcceptedNullNumberValueObject } from '../../../../Shared/domain/value-object/AcceptedNullNumberValueObject'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'

export class SiteLongitude extends AcceptedNullNumberValueObject {
	private static readonly MIN = -180
	private static readonly MAX = 180

	constructor(value: number | null) {
		super(value)
		this.ensureIsValidLongitude(value)
	}

	private ensureIsValidLongitude(value: number | null): void {
		if (value === null) {
			return
		}
		if (
			typeof value !== 'number' ||
			!Number.isFinite(value) ||
			value < SiteLongitude.MIN ||
			value > SiteLongitude.MAX
		) {
			throw new InvalidArgumentError('La longitud debe ser un número finito entre -180 y 180.')
		}
	}
}
