import { body, param } from 'express-validator'
import { idParamSchema, optimisticVersionBodySchema } from '../../Middleware/commonValidators'

const userNameSchema = () =>
	body('userName').isString().trim().notEmpty().withMessage('El nombre de usuario es requerido.')
const typeSchema = () => body('type').isString().trim().notEmpty().withMessage('El tipo de empleado es requerido.')

const sharedEmployeeOptionalSchema = () => [
	body('name').isString().optional({ nullable: true }),
	body('lastName').isString().optional({ nullable: true }),
	body('email').isString().optional({ nullable: true }),
	body('isStillWorking')
		.isBoolean()
		.withMessage('isStillWorking debe ser un valor booleano.')
		.optional({ nullable: true }),
	body('employeeCode').optional({ nullable: true }),
	body('nationality').isString().optional({ nullable: true }),
	body('cedula').optional({ nullable: true }),
	body('locationId')
		.isUUID()
		.withMessage('El ID de la ubicación debe ser un UUID válido.')
		.optional({ nullable: true }),
	body('unidadId').isUUID().withMessage('El ID de la unidad debe ser un UUID válido.').optional({ nullable: true }),
	body('cargoId').isUUID().withMessage('El ID del cargo debe ser un UUID válido.').optional({ nullable: true }),
	body('extension').isArray().withMessage('extension debe ser un arreglo.').optional(),
	body('phone').isArray().withMessage('phone debe ser un arreglo.').optional()
]

export const postEmployeeSchema = [userNameSchema(), typeSchema(), ...sharedEmployeeOptionalSchema()]

export const patchEmployeeSchema = [
	...idParamSchema,
	userNameSchema().optional(),
	typeSchema().optional(),
	optimisticVersionBodySchema(),
	...sharedEmployeeOptionalSchema()
]

export const employeeSignatureParamSchema = [
	param('identifier')
		.isString()
		.trim()
		.isLength({ min: 1, max: 64 })
		.withMessage('El identificador del empleado debe tener entre 1 y 64 caracteres.')
		.matches(/^[a-zA-Z0-9._-]+$/)
		.withMessage('El identificador del empleado contiene caracteres no permitidos.')
]
