import { body } from 'express-validator'

/**
 * @description Validation schema for local and LDAP login requests.
 */
export const loginSchema = [
	body('userNameOrEmail').isString().trim().notEmpty().withMessage('El usuario o correo electrónico es requerido.'),
	body('password').isString().notEmpty().withMessage('La contraseña no puede estar vacía.')
]
