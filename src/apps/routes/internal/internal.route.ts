import type { NextFunction, Request, Response, Router } from 'express'
import type { UserInternalValidateController } from '../../controllers/user/user.internal-validate.controller'
import { container } from '../../di/container'
import { UserDependencies } from '../../di/user/user.di'
import { internalAuthMiddleware } from '../../Middleware/internalAuthMiddleware'
import { idParamSchema } from '../../Middleware/commonValidators'
import { validateReqSchema } from '../../Middleware/validatorSchema'

export const register = async (router: Router) => {
	const userInternalValidateController: UserInternalValidateController = container.resolve(
		UserDependencies.UserInternalValidateController
	)

	router.get(
		'/internal/users/:id/validate',
		internalAuthMiddleware,
		idParamSchema,
		validateReqSchema,
		(req: Request, res: Response, next: NextFunction) => userInternalValidateController.run(req, res, next)
	)
}
