import { asClass, type AwilixContainer } from 'awilix'
import { SequelizeTodoRepository } from '../../../Contexts/Todo/infrastructure/sequelize/SequelizeTodoRepository'
import { TodoContextResolver } from '../../../Contexts/Todo/application/TodoContextResolver'
import { TodoCreator } from '../../../Contexts/Todo/application/TodoCreator'
import { TodoFinder } from '../../../Contexts/Todo/application/TodoFinder'
import { TodoFinderAll } from '../../../Contexts/Todo/application/TodoFinderAll'
import { TodoUpdater } from '../../../Contexts/Todo/application/TodoUpdater'
import { TodoClaimer } from '../../../Contexts/Todo/application/TodoClaimer'
import { TodoDeleter } from '../../../Contexts/Todo/application/TodoDeleter'
import { TodoChecklistManager } from '../../../Contexts/Todo/application/TodoChecklistManager'
import { TodoCommentCreator } from '../../../Contexts/Todo/application/TodoCommentCreator'
import { TodoBulkCreator } from '../../../Contexts/Todo/application/TodoBulkCreator'
import { TodoBatchFinder } from '../../../Contexts/Todo/application/TodoBatchFinder'
import { TodoGetAllController } from '../../controllers/todo/todo.get-all.controller'
import { TodoGetController } from '../../controllers/todo/todo.get.controller'
import { TodoPostController } from '../../controllers/todo/todo.post.controller'
import { TodoPatchController } from '../../controllers/todo/todo.patch.controller'
import { TodoClaimController } from '../../controllers/todo/todo.claim.controller'
import { TodoDeleteController } from '../../controllers/todo/todo.delete.controller'
import {
	TodoChecklistDeleteController,
	TodoChecklistPatchController,
	TodoChecklistPostController
} from '../../controllers/todo/todo-checklist.controller'
import { TodoCommentPostController } from '../../controllers/todo/todo-comment.post.controller'
import { TodoBulkPostController } from '../../controllers/todo/todo-bulk.post.controller'
import { TodoBatchGetAllController, TodoBatchGetController } from '../../controllers/todo/todo-batch.get.controller'

export enum TodoDependencies {
	Repository = 'todoRepository',
	ContextResolver = 'todoContextResolver',
	Creator = 'todoCreator',
	Finder = 'todoFinder',
	FinderAll = 'todoFinderAll',
	Updater = 'todoUpdater',
	Claimer = 'todoClaimer',
	Deleter = 'todoDeleter',
	ChecklistManager = 'todoChecklistManager',
	CommentCreator = 'todoCommentCreator',
	BulkCreator = 'todoBulkCreator',
	BatchFinder = 'todoBatchFinder',

	GetAllController = 'todoGetAllController',
	GetController = 'todoGetController',
	PostController = 'todoPostController',
	PatchController = 'todoPatchController',
	ClaimController = 'todoClaimController',
	DeleteController = 'todoDeleteController',
	ChecklistPostController = 'todoChecklistPostController',
	ChecklistPatchController = 'todoChecklistPatchController',
	ChecklistDeleteController = 'todoChecklistDeleteController',
	CommentPostController = 'todoCommentPostController',
	BulkPostController = 'todoBulkPostController',
	BatchGetAllController = 'todoBatchGetAllController',
	BatchGetController = 'todoBatchGetController'
}

export const register = (container: AwilixContainer) => {
	container.register({
		[TodoDependencies.Repository]: asClass(SequelizeTodoRepository).singleton(),
		[TodoDependencies.ContextResolver]: asClass(TodoContextResolver),
		[TodoDependencies.Creator]: asClass(TodoCreator),
		[TodoDependencies.Finder]: asClass(TodoFinder),
		[TodoDependencies.FinderAll]: asClass(TodoFinderAll),
		[TodoDependencies.Updater]: asClass(TodoUpdater),
		[TodoDependencies.Claimer]: asClass(TodoClaimer),
		[TodoDependencies.Deleter]: asClass(TodoDeleter),
		[TodoDependencies.ChecklistManager]: asClass(TodoChecklistManager),
		[TodoDependencies.CommentCreator]: asClass(TodoCommentCreator),
		[TodoDependencies.BulkCreator]: asClass(TodoBulkCreator),
		[TodoDependencies.BatchFinder]: asClass(TodoBatchFinder),

		[TodoDependencies.GetAllController]: asClass(TodoGetAllController),
		[TodoDependencies.GetController]: asClass(TodoGetController),
		[TodoDependencies.PostController]: asClass(TodoPostController),
		[TodoDependencies.PatchController]: asClass(TodoPatchController),
		[TodoDependencies.ClaimController]: asClass(TodoClaimController),
		[TodoDependencies.DeleteController]: asClass(TodoDeleteController),
		[TodoDependencies.ChecklistPostController]: asClass(TodoChecklistPostController),
		[TodoDependencies.ChecklistPatchController]: asClass(TodoChecklistPatchController),
		[TodoDependencies.ChecklistDeleteController]: asClass(TodoChecklistDeleteController),
		[TodoDependencies.CommentPostController]: asClass(TodoCommentPostController),
		[TodoDependencies.BulkPostController]: asClass(TodoBulkPostController),
		[TodoDependencies.BatchGetAllController]: asClass(TodoBatchGetAllController),
		[TodoDependencies.BatchGetController]: asClass(TodoBatchGetController)
	})
}
