import { ApiError } from '../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../Shared/infrastructure/utils/http-status'

export class TodoDoesNotExistError extends ApiError {
	constructor(id: string) {
		super(httpStatus[404].statusCode, `La tarea con ID '${id}' no existe.`)
	}
}

export class TodoBatchDoesNotExistError extends ApiError {
	constructor(id: string) {
		super(httpStatus[404].statusCode, `El lote de tareas '${id}' no existe.`)
	}
}

export class TodoChecklistItemDoesNotExistError extends ApiError {
	constructor(id: string) {
		super(httpStatus[404].statusCode, `El ítem de checklist '${id}' no existe.`)
	}
}
