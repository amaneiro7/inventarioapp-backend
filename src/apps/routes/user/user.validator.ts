import { body } from 'express-validator'

const idBodySchema = body('id').isUUID().withMessage('El ID del usuario debe ser un UUID válido.')
const passwordSchema = body('password').isString().notEmpty().withMessage('La contraseña actual es requerida.')
const newPasswordSchema = body('newPassword')
	.isString()
	.isLength({ min: 8 })
	.withMessage('La nueva contraseña debe tener al menos 8 caracteres.')
const reTypePasswordSchema = body('reTypePassword')
	.isString()
	.notEmpty()
	.withMessage('La confirmación de contraseña es requerida.')

export const registerUserSchema = [
	body('employeeId').isUUID().withMessage('El ID del empleado debe ser un UUID válido.'),
	body('roleId').isInt({ min: 1 }).withMessage('El ID del rol debe ser un número entero válido.')
]

export const changePasswordSchema = [passwordSchema, newPasswordSchema, reTypePasswordSchema]
export const forceChangePasswordSchema = [newPasswordSchema, reTypePasswordSchema]
export const userIdBodySchema = [idBodySchema]

export const updateUserSchema = [
	idBodySchema,
	body('payload').isObject().withMessage('El objeto payload es requerido.'),
	body('payload.roleId').optional().isInt({ min: 1 }).withMessage('El ID del rol debe ser un número entero válido.')
]
