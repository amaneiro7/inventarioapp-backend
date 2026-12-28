import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { StringValueObject } from '../../../Shared/domain/value-object/StringValueObject'

export const historyEntityTypes = {
	DEVICE: 'DEVICE',
	EMPLOYEE: 'EMPLOYEE',
	USER: 'USER',
	SOFTWARE: 'SOFTWARE',
	SOFTWARE_LICENSE: 'SOFTWARE_LICENSE',
	SOFTWARE_ASSIGNMENT: 'SOFTWARE_ASSIGNMENT',
	MANUAL: 'MANUAL',
	KNOWN_ERROR: 'KNOWN_ERROR',
	SHIPMENT: 'SHIPMENT',
	ACCESS_POLICY: 'ACCESS_POLICY',
	PERMISSION_GROUP: 'PERMISSION_GROUP',
	OPERATING_SYSTEM: 'OPERATING_SYSTEM',
	TODO: 'TODO',
	SOFTWARE_PROFILE: 'SOFTWARE_PROFILE'
} as const

export type HistoryEntityTypeValue = (typeof historyEntityTypes)[keyof typeof historyEntityTypes]

export class HistoryEntityType extends StringValueObject {
	constructor(readonly value: HistoryEntityTypeValue) {
		super(value)
		this.ensureIsValid(value)
	}

	private ensureIsValid(value: HistoryEntityTypeValue): void {
		if (!Object.values(historyEntityTypes).includes(value)) {
			throw new InvalidArgumentError(`El tipo de entidad de historial <${String(value)}> no es válido.`)
		}
	}
}
