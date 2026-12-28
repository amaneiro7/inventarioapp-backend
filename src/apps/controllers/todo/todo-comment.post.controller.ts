import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type TodoContextResolver } from '../../../Contexts/Todo/application/TodoContextResolver'
import { type TodoCommentCreator } from '../../../Contexts/Todo/application/TodoCommentCreator'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { TodoDependencies } from '../../di/todo/todo.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class TodoCommentPostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const resolver: TodoContextResolver = container.resolve(TodoDependencies.ContextResolver)
			const commentCreator: TodoCommentCreator = container.resolve(TodoDependencies.CommentCreator)
			const currentUser = await resolver.resolve(user)
			const result = await commentCreator.run({
				todoId: String(req.params.id),
				body: String(req.body.body ?? ''),
				currentUser
			})
			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.TODO_COMMENT_ADDED,
				id: result.id
			})
		} catch (error) {
			next(error)
		}
	}
}
