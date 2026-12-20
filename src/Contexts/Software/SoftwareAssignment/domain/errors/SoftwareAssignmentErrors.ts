import { ApiError } from '../../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'

export class SoftwareAssignmentDoesNotExistError extends ApiError {
	constructor(value: string) {
		super(httpStatus[404].statusCode, `La asignación de software '${value}' no existe.`)
	}
}
