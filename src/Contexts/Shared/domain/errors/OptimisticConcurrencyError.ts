import httpStatus from '../../infrastructure/utils/http-status'
import { ApiError } from './ApiError'

export class OptimisticConcurrencyError extends ApiError {
	constructor(
		message = 'El registro fue modificado por otro usuario. Recarga los datos antes de intentar guardar nuevamente.'
	) {
		super(httpStatus[409].statusCode, message, true)
	}
}
