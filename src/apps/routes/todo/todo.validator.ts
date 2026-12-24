import { type NextFunction, type Request, type Response } from 'express'
import { body, param } from 'express-validator'
import { idParamSchema, optimisticVersionBodySchema } from '../../Middleware/commonValidators'
import { TaskPriorityEnum } from '../../../Contexts/Todo/domain/valueObject/TaskPriority'
import { TaskStatusEnum } from '../../../Contexts/Todo/domain/valueObject/TaskStatus'
import { TaskVisibilityEnum } from '../../../Contexts/Todo/domain/valueObject/TaskVisibility'

export const parseTodoBulkMultipartBody = (req: Request, _res: Response, next: NextFunction): void => {
	if (!req.body || typeof req.body !== 'object') {
		next()
		return
	}
	const bodyObj = req.body as Record<string, unknown>
	if (typeof bodyObj.checklistItems === 'string') {
		const trimmed = bodyObj.checklistItems.trim()
		if (trimmed === '') {
			bodyObj.checklistItems = []
		} else if (trimmed.startsWith('[')) {
			try {
				bodyObj.checklistItems = JSON.parse(trimmed)
			} catch {
				// Deja que express-validator reporte error si JSON es inválido
			}
		} else {
			bodyObj.checklistItems = [trimmed]
		}
	}
	next()
}

export const postTodoSchema = [
	body('title')
		.isString()
		.trim()
		.isLength({ min: 2, max: 200 })
		.withMessage('El título de la tarea debe tener entre 2 y 200 caracteres.'),
	body('description').isString().isLength({ max: 5000 }).optional(),
	body('parentId').isUUID().withMessage('parentId debe ser un UUID válido.').optional({ nullable: true }),
	body('status').isIn(Object.values(TaskStatusEnum)).withMessage('El estado de la tarea no es válido.').optional(),
	body('visibility')
		.isIn(Object.values(TaskVisibilityEnum))
		.withMessage('La visibilidad de la tarea no es válida.')
		.optional(),
	body('priority')
		.isIn(Object.values(TaskPriorityEnum))
		.withMessage('La prioridad de la tarea no es válida.')
		.optional(),
	body('dueDate').isISO8601().withMessage('dueDate debe tener formato ISO 8601.').optional({ nullable: true }),
	body('unidadId').isUUID().withMessage('unidadId debe ser un UUID válido.').optional({ nullable: true }),
	body('assignedTo').isUUID().withMessage('assignedTo debe ser un UUID válido.').optional({ nullable: true }),
	body('deviceId').isUUID().withMessage('deviceId debe ser un UUID válido.').optional({ nullable: true }),
	body('locationId').isUUID().withMessage('locationId debe ser un UUID válido.').optional({ nullable: true }),
	body('employeeId').isUUID().withMessage('employeeId debe ser un UUID válido.').optional({ nullable: true }),
	body('checklistItems').isArray().withMessage('checklistItems debe ser un arreglo.').optional(),
	body('checklistItems.*').isString().trim().notEmpty().optional()
]

export const patchTodoSchema = [
	...idParamSchema,
	body('title')
		.isString()
		.trim()
		.isLength({ min: 2, max: 200 })
		.withMessage('El título de la tarea debe tener entre 2 y 200 caracteres.')
		.optional(),
	body('description').isString().isLength({ max: 5000 }).optional(),
	body('parentId').isUUID().withMessage('parentId debe ser un UUID válido.').optional({ nullable: true }),
	body('status').isIn(Object.values(TaskStatusEnum)).withMessage('El estado de la tarea no es válido.').optional(),
	body('visibility')
		.isIn(Object.values(TaskVisibilityEnum))
		.withMessage('La visibilidad de la tarea no es válida.')
		.optional(),
	body('priority')
		.isIn(Object.values(TaskPriorityEnum))
		.withMessage('La prioridad de la tarea no es válida.')
		.optional(),
	body('dueDate').isISO8601().withMessage('dueDate debe tener formato ISO 8601.').optional({ nullable: true }),
	body('unidadId').isUUID().withMessage('unidadId debe ser un UUID válido.').optional({ nullable: true }),
	body('assignedTo').isUUID().withMessage('assignedTo debe ser un UUID válido.').optional({ nullable: true }),
	body('deviceId').isUUID().withMessage('deviceId debe ser un UUID válido.').optional({ nullable: true }),
	body('locationId').isUUID().withMessage('locationId debe ser un UUID válido.').optional({ nullable: true }),
	body('employeeId').isUUID().withMessage('employeeId debe ser un UUID válido.').optional({ nullable: true }),
	optimisticVersionBodySchema()
]

export const claimTodoSchema = [
	...idParamSchema,
	body('startImmediately').isBoolean().withMessage('startImmediately debe ser booleano.').optional()
]

export const postChecklistItemSchema = [
	...idParamSchema,
	body('label').isString().trim().notEmpty().withMessage('El texto del ítem es requerido.'),
	body('position').isInt({ min: 0 }).withMessage('position debe ser entero >= 0.').optional()
]

export const patchChecklistItemSchema = [
	...idParamSchema,
	param('itemId').isUUID().withMessage('El itemId en la URL debe ser un UUID válido.'),
	body('isCompleted').isBoolean().withMessage('isCompleted debe ser booleano.').optional(),
	body('label').isString().trim().notEmpty().optional()
]

export const deleteChecklistItemSchema = [
	...idParamSchema,
	param('itemId').isUUID().withMessage('El itemId en la URL debe ser un UUID válido.')
]

export const postTodoCommentSchema = [
	...idParamSchema,
	body('body').isString().trim().notEmpty().withMessage('El cuerpo del comentario es requerido.')
]

export const postTodoBulkSchema = [
	body('batchName')
		.isString()
		.trim()
		.isLength({ min: 2, max: 180 })
		.withMessage('batchName debe tener entre 2 y 180 caracteres.'),
	body('batchDescription').isString().optional({ nullable: true }),
	body('visibility')
		.isIn([TaskVisibilityEnum.TEAM, TaskVisibilityEnum.ASSIGNED])
		.withMessage('La visibilidad del lote debe ser equipo o asignada.')
		.optional(),
	body('priority').isIn(Object.values(TaskPriorityEnum)).optional(),
	body('dueDate').isISO8601().optional({ nullable: true }),
	body('unidadId').isUUID().optional({ nullable: true }),
	body('assignedTo').isUUID().optional({ nullable: true }),
	body('checklistItems').isArray().optional(),
	body('checklistItems.*').isString().trim().notEmpty().optional(),
	// Obligatorio cuando no hay req.file Excel
	body('titleTemplate')
		.if((_val, { req }) => !req.file)
		.isString()
		.trim()
		.isLength({ min: 2, max: 200 })
		.withMessage('titleTemplate es requerido para lotes desde dispositivos.'),
	body('descriptionTemplate').isString().optional(),
	body('deviceIds')
		.if((_val, { req }) => !req.file)
		.isArray({ min: 1 })
		.withMessage('deviceIds debe ser un arreglo con al menos un UUID cuando no se adjunta Excel.'),
	body('deviceIds.*').isUUID().withMessage('Cada deviceId debe ser un UUID válido.').optional()
]
