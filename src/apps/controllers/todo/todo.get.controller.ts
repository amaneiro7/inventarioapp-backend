import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type TodoContextResolver } from '../../../Contexts/Todo/application/TodoContextResolver'
import { type TodoFinder } from '../../../Contexts/Todo/application/TodoFinder'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { TodoDependencies } from '../../di/todo/todo.di'

export class TodoGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const resolver: TodoContextResolver = container.resolve(TodoDependencies.ContextResolver)
			const finder: TodoFinder = container.resolve(TodoDependencies.Finder)
			const currentUser = await resolver.resolve(user)
			const data = await finder.run({ id: String(req.params.id), currentUser })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
