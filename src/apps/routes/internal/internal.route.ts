import type { NextFunction, Request, Response, Router } from 'express'
import { body } from 'express-validator'
import type { UserInternalValidateController } from '../../controllers/user/user.internal-validate.controller'
import type { DeviceGetController } from '../../controllers/device/device.get.controller'
import type { DeviceAgentSyncPostController } from '../../controllers/device/device-agent-sync.controller'
import type { EmployeeGetController } from '../../controllers/employee/employee.get.controller'
import { container } from '../../di/container'
import { UserDependencies } from '../../di/user/user.di'
import { DeviceDependencies } from '../../di/device/device.di'
import { EmployeeDependencies } from '../../di/employee/employee.di'
import { internalAuthMiddleware } from '../../Middleware/internalAuthMiddleware'
import { idParamSchema } from '../../Middleware/commonValidators'
import { validateReqSchema } from '../../Middleware/validatorSchema'

export const register = async (router: Router) => {
	const userInternalValidateController: UserInternalValidateController = container.resolve(
		UserDependencies.UserInternalValidateController
	)
	const deviceGetController: DeviceGetController = container.resolve(DeviceDependencies.GetController)
	const deviceAgentSyncPostController: DeviceAgentSyncPostController = container.resolve(
		DeviceDependencies.AgentSyncController
	)
	const employeeGetController: EmployeeGetController = container.resolve(EmployeeDependencies.GetController)

	router.get(
		'/internal/users/:id/validate',
		internalAuthMiddleware,
		idParamSchema,
		validateReqSchema,
		(req: Request, res: Response, next: NextFunction) => userInternalValidateController.run(req, res, next)
	)

	router.get(
		'/internal/devices/:id',
		internalAuthMiddleware,
		idParamSchema,
		validateReqSchema,
		(req: Request, res: Response, next: NextFunction) => deviceGetController.run(req, res, next)
	)

	router.get(
		'/internal/employees/:id',
		internalAuthMiddleware,
		idParamSchema,
		validateReqSchema,
		(req: Request, res: Response, next: NextFunction) => employeeGetController.run(req, res, next)
	)

	router.post(
		'/internal/inventory/sync',
		internalAuthMiddleware,
		body('serial').isString().trim().notEmpty().withMessage('El serial del equipo es requerido.'),
		validateReqSchema,
		(req: Request, res: Response, next: NextFunction) => deviceAgentSyncPostController.run(req, res, next)
	)
}
