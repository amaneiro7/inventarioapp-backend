import { ApiError, InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'

export class SoftwareDoesNotExistError extends ApiError {
	constructor(value: string) {
		super(httpStatus[404].statusCode, `El software '${value}' no existe.`)
	}
}

export class SoftwareAlreadyExistError extends InvalidArgumentError {
	constructor(name: string) {
		super(`Ya existe un software registrado con el nombre '${name}'.`)
	}
}
