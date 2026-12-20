import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { AcceptedNullStringValueObject } from '../../../../Shared/domain/value-object/AcceptedNullStringValueObject'

export class SoftwareOfficialUrl extends AcceptedNullStringValueObject {
	private readonly MAX_LENGTH = 500

	constructor(value: string | null) {
		super(value)
		this.ensureLengthIsSmallerThan(this.MAX_LENGTH)
		this.ensureIsValidUrl()
	}

	private ensureIsValidUrl(): void {
		if (!this.value) return
		try {
			const parsed = new URL(this.value)
			if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
				throw new Error('Invalid protocol')
			}
		} catch {
			throw new InvalidArgumentError(`La URL oficial <${this.value}> no tiene un formato HTTP/HTTPS válido.`)
		}
	}
}
