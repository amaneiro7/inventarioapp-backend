import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type TodoContextResolver } from '../../../Contexts/Todo/application/TodoContextResolver'
import { type TodoBulkCreator } from '../../../Contexts/Todo/application/TodoBulkCreator'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { TodoDependencies } from '../../di/todo/todo.di'
import { SUCCESS_MESSAGES } from '../../constants/messages'

export class TodoBulkPostController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const resolver: TodoContextResolver = container.resolve(TodoDependencies.ContextResolver)
			const bulkCreator: TodoBulkCreator = container.resolve(TodoDependencies.BulkCreator)
			const currentUser = await resolver.resolve(user)

			const result = req.file
				? await bulkCreator.runFromExcel({
						params: {
							fileBuffer: req.file.buffer,
							batchName: req.body.batchName,
							batchDescription: req.body.batchDescription,
							defaultVisibility: req.body.visibility,
							defaultUnidadId: req.body.unidadId,
							defaultPriority: req.body.priority,
							defaultDueDate: req.body.dueDate,
							checklistItems: req.body.checklistItems
						},
						currentUser
					})
				: await bulkCreator.runFromDevices({
						params: req.body,
						currentUser
					})

			res.status(httpStatus[201].statusCode).json({
				message: SUCCESS_MESSAGES.TODO_BULK_CREATED,
				...result
			})
		} catch (error) {
			next(error)
		}
	}
}
