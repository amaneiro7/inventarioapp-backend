import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type TodoContextResolver } from '../../../Contexts/Todo/application/TodoContextResolver'
import { type TodoDeleter } from '../../../Contexts/Todo/application/TodoDeleter'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { TodoDependencies } from '../../di/todo/todo.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class TodoDeleteController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const resolver: TodoContextResolver = container.resolve(TodoDependencies.ContextResolver)
			const deleter: TodoDeleter = container.resolve(TodoDependencies.Deleter)
			const currentUser = await resolver.resolve(user)
			await deleter.run({ id: String(req.params.id), currentUser })
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.TODO_DELETED
			})
		} catch (error) {
			next(error)
		}
	}
}
