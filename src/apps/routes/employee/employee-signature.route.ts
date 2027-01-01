import type { Router } from 'express'
import type { EmployeeSignatureGetController } from '../../controllers/employee/employee.signature.get.controller'
import { publicClientMiddleware } from '../../Middleware/publicClientMiddleware'
import { publicSignatureLimiter } from '../../Middleware/loginRateLimit'
import { EmployeeDependencies } from '../../di/employee/employee.di'
import { container } from '../../di/container'
import { validateReqSchema } from '../../Middleware/validatorSchema'
import { employeeSignatureParamSchema } from './employee.validator'

export const register = async (router: Router) => {
	const signatureController: EmployeeSignatureGetController = container.resolve(
		EmployeeDependencies.SignatureGetController
	)

	router.get(
		'/public/employees/signature/:identifier',
		publicSignatureLimiter,
		publicClientMiddleware,
		employeeSignatureParamSchema,
		validateReqSchema,
		signatureController.run.bind(signatureController)
	)
}
