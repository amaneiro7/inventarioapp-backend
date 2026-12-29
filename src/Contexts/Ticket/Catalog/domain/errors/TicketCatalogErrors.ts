import { ApiError } from '../../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'

export class TicketAreaDoesNotExistError extends ApiError {
	constructor(id: string) {
		super(httpStatus[404].statusCode, `El área de tickets <${id}> no existe.`)
	}
}

export class TicketCategoryDoesNotExistError extends ApiError {
	constructor(id: string) {
		super(httpStatus[404].statusCode, `La categoría de tickets <${id}> no existe.`)
	}
}

export class TicketTemplateDoesNotExistError extends ApiError {
	constructor(id: string) {
		super(httpStatus[404].statusCode, `La plantilla de tickets <${id}> no existe.`)
	}
}

export class TicketRoutingRuleDoesNotExistError extends ApiError {
	constructor(id: string) {
		super(httpStatus[404].statusCode, `La regla de enrutamiento <${id}> no existe.`)
	}
}
