import { EnumValueObject } from '../../../../Shared/domain/value-object/EnumValueObject'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'

export enum UserTypeEnum {
	STAFF = 'STAFF',
	PORTAL = 'PORTAL',
	SYSTEM = 'SYSTEM'
}

export class UserType extends EnumValueObject<UserTypeEnum> {
	constructor(public readonly value: UserTypeEnum) {
		super(value, Object.values(UserTypeEnum))
	}

	protected throwErrorForInvalidValue(value: UserTypeEnum): void {
		throw new InvalidArgumentError(`Tipo de usuario inválido: '${value}'.`)
	}
}
