import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type TodoContextResolver } from '../../../Contexts/Todo/application/TodoContextResolver'
import { type TodoUpdater } from '../../../Contexts/Todo/application/TodoUpdater'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { TodoDependencies } from '../../di/todo/todo.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class TodoPatchController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const resolver: TodoContextResolver = container.resolve(TodoDependencies.ContextResolver)
			const updater: TodoUpdater = container.resolve(TodoDependencies.Updater)
			const currentUser = await resolver.resolve(user)
			await updater.run({
				id: String(req.params.id),
				params: req.body,
				currentUser
			})
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.TODO_UPDATED
			})
		} catch (error) {
			next(error)
		}
	}
}
