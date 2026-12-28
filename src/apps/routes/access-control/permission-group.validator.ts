import { body } from 'express-validator'
import { idParamSchema, optimisticVersionBodySchema } from '../../Middleware/commonValidators'

const nameSchema = () =>
	body('name').isString().trim().notEmpty().withMessage('El nombre del grupo de permisos es requerido.')
const descriptionSchema = () => body('description').isString().optional({ nullable: true })

export const postPermissionGroupSchema = [
	nameSchema(),
	descriptionSchema(),
	body('permissions').isArray().withMessage('permissions debe ser un arreglo de UUIDs.').optional(),
	body('permissions.*').isUUID().withMessage('Cada ID de permiso debe ser un UUID válido.')
]

export const patchPermissionGroupSchema = [
	...idParamSchema,
	nameSchema().optional(),
	descriptionSchema(),
	body('permissionsToAdd').isArray().withMessage('permissionsToAdd debe ser un arreglo de UUIDs.').optional(),
	body('permissionsToAdd.*').isUUID().withMessage('Cada ID de permiso a añadir debe ser un UUID válido.'),
	body('permissionsToRevoke').isArray().withMessage('permissionsToRevoke debe ser un arreglo de UUIDs.').optional(),
	body('permissionsToRevoke.*').isUUID().withMessage('Cada ID de permiso a revocar debe ser un UUID válido.'),
	optimisticVersionBodySchema()
]
