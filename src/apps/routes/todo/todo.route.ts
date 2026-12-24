import { type Router } from 'express'
import { container } from '../../di/container'
import { TodoDependencies } from '../../di/todo/todo.di'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { hasPermission } from '../../Middleware/authorization'
import { criteriaConverterMiddleware } from '../../Middleware/criteriaConverterMiddleware'
import { idParamSchema } from '../../Middleware/commonValidators'
import { validateReqSchema } from '../../Middleware/validatorSchema'
import { todoExcelUpload } from '../../Middleware/todoExcelUpload'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'
import { type TodoGetAllController } from '../../controllers/todo/todo.get-all.controller'
import { type TodoGetController } from '../../controllers/todo/todo.get.controller'
import { type TodoPostController } from '../../controllers/todo/todo.post.controller'
import { type TodoPatchController } from '../../controllers/todo/todo.patch.controller'
import { type TodoClaimController } from '../../controllers/todo/todo.claim.controller'
import { type TodoDeleteController } from '../../controllers/todo/todo.delete.controller'
import {
	type TodoChecklistDeleteController,
	type TodoChecklistPatchController,
	type TodoChecklistPostController
} from '../../controllers/todo/todo-checklist.controller'
import { type TodoCommentPostController } from '../../controllers/todo/todo-comment.post.controller'
import { type TodoBulkPostController } from '../../controllers/todo/todo-bulk.post.controller'
import {
	type TodoBatchGetAllController,
	type TodoBatchGetController
} from '../../controllers/todo/todo-batch.get.controller'
import {
	claimTodoSchema,
	deleteChecklistItemSchema,
	parseTodoBulkMultipartBody,
	patchChecklistItemSchema,
	patchTodoSchema,
	postChecklistItemSchema,
	postTodoBulkSchema,
	postTodoCommentSchema,
	postTodoSchema
} from './todo.validator'

export const register = async (router: Router) => {
	const getAllController: TodoGetAllController = container.resolve(TodoDependencies.GetAllController)
	const getController: TodoGetController = container.resolve(TodoDependencies.GetController)
	const postController: TodoPostController = container.resolve(TodoDependencies.PostController)
	const patchController: TodoPatchController = container.resolve(TodoDependencies.PatchController)
	const claimController: TodoClaimController = container.resolve(TodoDependencies.ClaimController)
	const deleteController: TodoDeleteController = container.resolve(TodoDependencies.DeleteController)
	const checklistPostController: TodoChecklistPostController = container.resolve(
		TodoDependencies.ChecklistPostController
	)
	const checklistPatchController: TodoChecklistPatchController = container.resolve(
		TodoDependencies.ChecklistPatchController
	)
	const checklistDeleteController: TodoChecklistDeleteController = container.resolve(
		TodoDependencies.ChecklistDeleteController
	)
	const commentPostController: TodoCommentPostController = container.resolve(TodoDependencies.CommentPostController)
	const bulkPostController: TodoBulkPostController = container.resolve(TodoDependencies.BulkPostController)
	const batchGetAllController: TodoBatchGetAllController = container.resolve(TodoDependencies.BatchGetAllController)
	const batchGetController: TodoBatchGetController = container.resolve(TodoDependencies.BatchGetController)

	// --- Rutas específicas antes de /todos/:id ---
	/**
	 * @swagger
	 * /todos/batches:
	 *   get:
	 *     tags: [To-Do]
	 *     summary: Listar lotes/campañas de tareas masivas visibles al usuario
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista de lotes con conteo de completadas.
	 */
	router.get(
		'/todos/batches',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.READ_LIST),
		batchGetAllController.run.bind(batchGetAllController)
	)

	/**
	 * @swagger
	 * /todos/batches/{id}:
	 *   get:
	 *     tags: [To-Do]
	 *     summary: Obtener detalle y progreso de un lote de tareas
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema: { type: string, format: uuid }
	 *     responses:
	 *       '200':
	 *         description: Detalle del lote.
	 */
	router.get(
		'/todos/batches/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.READ),
		idParamSchema,
		validateReqSchema,
		batchGetController.run.bind(batchGetController)
	)

	/**
	 * @swagger
	 * /todos/bulk:
	 *   post:
	 *     tags: [To-Do]
	 *     summary: Crear tareas masivas desde una lista de equipos (JSON) o desde un archivo Excel (.xlsx)
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '201':
	 *         description: Lote de tareas creado exitosamente.
	 */
	router.post(
		'/todos/bulk',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.CREATE_BULK),
		todoExcelUpload('file'),
		parseTodoBulkMultipartBody,
		postTodoBulkSchema,
		validateReqSchema,
		bulkPostController.run.bind(bulkPostController)
	)

	/**
	 * @swagger
	 * /todos:
	 *   get:
	 *     tags: [To-Do]
	 *     summary: Listar tareas visibles (propias privadas descifradas, asignadas y cola de equipo por Unidad)
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Lista paginada de tareas.
	 */
	router.get(
		'/todos/',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.READ_LIST),
		criteriaConverterMiddleware,
		getAllController.run.bind(getAllController)
	)

	/**
	 * @swagger
	 * /todos/{id}:
	 *   get:
	 *     tags: [To-Do]
	 *     summary: Obtener detalle de una tarea por ID
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Detalle completo con checklist, comentarios y subtareas.
	 */
	router.get(
		'/todos/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.READ),
		idParamSchema,
		validateReqSchema,
		getController.run.bind(getController)
	)

	/**
	 * @swagger
	 * /todos:
	 *   post:
	 *     tags: [To-Do]
	 *     summary: Crear una tarea (privada cifrada, de equipo o asignada)
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '201':
	 *         description: Tarea creada exitosamente.
	 */
	router.post(
		'/todos/',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.CREATE),
		postTodoSchema,
		validateReqSchema,
		postController.run.bind(postController)
	)

	/**
	 * @swagger
	 * /todos/{id}:
	 *   patch:
	 *     tags: [To-Do]
	 *     summary: Actualizar una tarea existente
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Tarea actualizada.
	 *       '409':
	 *         description: Conflicto de concurrencia optimista.
	 */
	router.patch(
		'/todos/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.UPDATE),
		patchTodoSchema,
		validateReqSchema,
		patchController.run.bind(patchController)
	)

	/**
	 * @swagger
	 * /todos/{id}/claim:
	 *   patch:
	 *     tags: [To-Do]
	 *     summary: Auto-asignarse una tarea abierta del equipo
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       '200':
	 *         description: Tarea asignada al usuario actual.
	 */
	router.patch(
		'/todos/:id/claim',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.CLAIM),
		claimTodoSchema,
		validateReqSchema,
		claimController.run.bind(claimController)
	)

	router.post(
		'/todos/:id/checklist',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.UPDATE),
		postChecklistItemSchema,
		validateReqSchema,
		checklistPostController.run.bind(checklistPostController)
	)

	router.patch(
		'/todos/:id/checklist/:itemId',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.UPDATE),
		patchChecklistItemSchema,
		validateReqSchema,
		checklistPatchController.run.bind(checklistPatchController)
	)

	router.delete(
		'/todos/:id/checklist/:itemId',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.UPDATE),
		deleteChecklistItemSchema,
		validateReqSchema,
		checklistDeleteController.run.bind(checklistDeleteController)
	)

	router.post(
		'/todos/:id/comments',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.READ),
		postTodoCommentSchema,
		validateReqSchema,
		commentPostController.run.bind(commentPostController)
	)

	router.delete(
		'/todos/:id',
		...protectedRoute,
		hasPermission(PERMISSIONS.TODOS.DELETE),
		idParamSchema,
		validateReqSchema,
		deleteController.run.bind(deleteController)
	)
}
