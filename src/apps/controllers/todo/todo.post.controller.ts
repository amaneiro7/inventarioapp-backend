import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type TodoContextResolver } from '../../../Contexts/Todo/application/TodoContextResolver'
import { type TodoCreator } from '../../../Contexts/Todo/application/TodoCreator'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { TodoDependencies } from '../../di/todo/todo.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class TodoPostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const resolver: TodoContextResolver = container.resolve(TodoDependencies.ContextResolver)
			const creator: TodoCreator = container.resolve(TodoDependencies.Creator)
			const currentUser = await resolver.resolve(user)
			const result = await creator.run({
				params: req.body,
				currentUser
			})
			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.TODO_CREATED,
				id: result.id
			})
		} catch (error) {
			next(error)
		}
	}
}
