import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type TodoContextResolver } from '../../../Contexts/Todo/application/TodoContextResolver'
import { type TodoClaimer } from '../../../Contexts/Todo/application/TodoClaimer'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { TodoDependencies } from '../../di/todo/todo.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class TodoClaimController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const resolver: TodoContextResolver = container.resolve(TodoDependencies.ContextResolver)
			const claimer: TodoClaimer = container.resolve(TodoDependencies.Claimer)
			const currentUser = await resolver.resolve(user)
			await claimer.run({
				id: String(req.params.id),
				currentUser,
				startImmediately: req.body?.startImmediately ?? true
			})
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.TODO_CLAIMED
			})
		} catch (error) {
			next(error)
		}
	}
}
