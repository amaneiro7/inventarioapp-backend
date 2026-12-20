import { ApiError, InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'

export class ManualDoesNotExistError extends ApiError {
	constructor(value: string) {
		super(httpStatus[404].statusCode, `El manual '${value}' no existe.`)
	}
}

export class ManualAlreadyExistError extends InvalidArgumentError {
	constructor(slug: string) {
		super(`Ya existe un manual registrado con el slug '${slug}'.`)
	}
}

export class ManualFileNotFoundError extends ApiError {
	constructor(id: string) {
		super(httpStatus[404].statusCode, `El manual '${id}' no tiene un archivo PDF adjunto disponible.`)
	}
}

export class ManualPublishRequirementsError extends InvalidArgumentError {}
