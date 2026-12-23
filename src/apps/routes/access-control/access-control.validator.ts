import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const nameSchema = () =>
	body('name').isString().trim().notEmpty().withMessage('El nombre de la política de acceso es requerido.')
const prioritySchema = () =>
	body('priority').isInt({ min: 0 }).withMessage('La prioridad debe ser un número entero mayor o igual a 0.')
const roleIdSchema = () =>
	body('roleId')
		.isInt({ min: 1 })
		.withMessage('El ID del rol debe ser un número entero válido.')
		.optional({ nullable: true })
const cargoIdSchema = () =>
	body('cargoId').isUUID().withMessage('El ID del cargo debe ser un UUID válido.').optional({ nullable: true })
const unidadIdSchema = () =>
	body('unidadId').isUUID().withMessage('El ID de la unidad debe ser un UUID válido.').optional({ nullable: true })
const permissionGroupIdsSchema = () => [
	body('permissionGroupIds')
		.isArray({ min: 1 })
		.withMessage('Debe especificar al menos un grupo de permisos válido.'),
	body('permissionGroupIds.*').isUUID().withMessage('Cada ID de grupo de permisos debe ser un UUID válido.')
]
const allowedCategoryIdsSchema = () => [
	body('allowedCategoryIds')
		.custom(value => value === null || Array.isArray(value))
		.withMessage('allowedCategoryIds debe ser un arreglo de IDs de categoría o null.')
		.optional({ nullable: true }),
	body('allowedCategoryIds.*')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('Cada allowedCategoryId debe ser un identificador válido.')
		.optional()
]

export const postAccessPolicySchema = [
	nameSchema(),
	prioritySchema(),
	roleIdSchema(),
	cargoIdSchema(),
	unidadIdSchema(),
	...permissionGroupIdsSchema(),
	...allowedCategoryIdsSchema()
]

export const patchAccessPolicySchema = [
	...idParamSchema,
	nameSchema().optional(),
	prioritySchema().optional(),
	roleIdSchema(),
	cargoIdSchema(),
	unidadIdSchema(),
	body('version').isInt({ min: 0 }).withMessage('La versión debe ser un número entero mayor o igual a 0.').optional(),
	body('permissionGroupIds').isArray().withMessage('permissionGroupIds debe ser un arreglo de UUIDs.').optional(),
	body('permissionGroupIds.*').isUUID().withMessage('Cada ID de grupo de permisos debe ser un UUID válido.'),
	...allowedCategoryIdsSchema()
]
