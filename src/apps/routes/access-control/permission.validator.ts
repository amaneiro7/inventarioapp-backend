import { body } from 'express-validator'

export const postPermissionSchema = [
	body('name').isString().trim().notEmpty().withMessage('El nombre del permiso es requerido.'),
	body('description').isString().optional({ nullable: true })
]
