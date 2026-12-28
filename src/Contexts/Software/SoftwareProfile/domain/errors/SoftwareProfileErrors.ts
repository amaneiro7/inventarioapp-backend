import { ApiError, InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'

export class SoftwareProfileDoesNotExistError extends ApiError {
	constructor(value: string) {
		super(httpStatus[404].statusCode, `El perfil de software '${value}' no existe.`)
	}
}

export class SoftwareProfileAlreadyExistError extends InvalidArgumentError {
	constructor(name: string) {
		super(`Ya existe un perfil de software registrado con el nombre '${name}'.`)
	}
}
