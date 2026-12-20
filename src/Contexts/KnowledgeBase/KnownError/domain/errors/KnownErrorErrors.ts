import { ApiError, InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'

export class KnownErrorDoesNotExistError extends ApiError {
	constructor(value: string) {
		super(httpStatus[404].statusCode, `El error conocido '${value}' no existe.`)
	}
}

export class KnownErrorAlreadyExistError extends InvalidArgumentError {
	constructor(code: string) {
		super(`Ya existe un error conocido registrado con el código '${code}'.`)
	}
}
