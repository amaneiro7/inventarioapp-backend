import { ApiError } from '../../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../../Shared/domain/errors/ForbiddenError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'

export class TicketDoesNotExistError extends ApiError {
	constructor(id: string) {
		super(httpStatus[404].statusCode, `El ticket <${id}> no existe.`)
	}
}

export class TicketInvalidStateTransitionError extends ApiError {
	constructor(message: string) {
		super(httpStatus[409].statusCode, message)
	}
}

export class TicketAttachmentDoesNotExistError extends ApiError {
	constructor(attachmentId: string) {
		super(httpStatus[404].statusCode, `El adjunto <${attachmentId}> no existe en este ticket.`)
	}
}

export class TicketChecklistItemDoesNotExistError extends ApiError {
	constructor(itemId: string) {
		super(httpStatus[404].statusCode, `El ítem de checklist <${itemId}> no existe en este ticket.`)
	}
}

export class TicketFirstContactResolutionForbiddenError extends ForbiddenError {
	constructor() {
		super('Esta plantilla no permite resolución en primer contacto fuera de la unidad asignada.')
	}
}

export class TicketSelfUnitCreationForbiddenError extends ForbiddenError {
	constructor(message?: string) {
		super(message ?? 'No está permitido registrar tickets dirigidos a tu propia unidad.')
	}
}

export class TicketSelfClaimForbiddenError extends ForbiddenError {
	constructor() {
		super('Esta plantilla requiere que un coordinador con permiso de asignación (tickets:assign) asigne el caso.')
	}
}
