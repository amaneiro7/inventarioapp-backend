import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type TodoContextResolver } from '../../../Contexts/Todo/application/TodoContextResolver'
import { type TodoChecklistManager } from '../../../Contexts/Todo/application/TodoChecklistManager'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { TodoDependencies } from '../../di/todo/todo.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class TodoChecklistPostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const resolver: TodoContextResolver = container.resolve(TodoDependencies.ContextResolver)
			const manager: TodoChecklistManager = container.resolve(TodoDependencies.ChecklistManager)
			const currentUser = await resolver.resolve(user)
			const result = await manager.addItem({
				todoId: String(req.params.id),
				label: String(req.body.label ?? ''),
				position: req.body.position ?? 0,
				currentUser
			})
			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.TODO_CHECKLIST_UPDATED,
				id: result.id
			})
		} catch (error) {
			next(error)
		}
	}
}

export class TodoChecklistPatchController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const resolver: TodoContextResolver = container.resolve(TodoDependencies.ContextResolver)
			const manager: TodoChecklistManager = container.resolve(TodoDependencies.ChecklistManager)
			const currentUser = await resolver.resolve(user)
			await manager.updateItem({
				todoId: String(req.params.id),
				itemId: String(req.params.itemId),
				isCompleted: req.body.isCompleted,
				label: req.body.label,
				currentUser
			})
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.TODO_CHECKLIST_UPDATED
			})
		} catch (error) {
			next(error)
		}
	}
}

export class TodoChecklistDeleteController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const resolver: TodoContextResolver = container.resolve(TodoDependencies.ContextResolver)
			const manager: TodoChecklistManager = container.resolve(TodoDependencies.ChecklistManager)
			const currentUser = await resolver.resolve(user)
			await manager.removeItem({
				todoId: String(req.params.id),
				itemId: String(req.params.itemId),
				currentUser
			})
			res.status(httpStatus[200].statusCode).json({
				message: SUCCESS_MESSAGES.TODO_CHECKLIST_UPDATED
			})
		} catch (error) {
			next(error)
		}
	}
}
