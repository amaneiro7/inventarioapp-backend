import { ApiError } from '../../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'

export class SoftwareLicenseDoesNotExistError extends ApiError {
	constructor(value: string) {
		super(httpStatus[404].statusCode, `La licencia de software '${value}' no existe.`)
	}
}
