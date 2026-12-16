import { body } from 'express-validator'
import { stringIdParamSchema } from '../../Middleware/commonValidators'

export const regionIdParamSchema = [...stringIdParamSchema]

export const patchRegionSchema = [
	...stringIdParamSchema,
	body('name')
		.optional()
		.isString()
		.trim()
		.notEmpty()
		.withMessage('El nombre de la región debe ser una cadena de texto no vacía.'),
	body('administrativeRegionId')
		.optional()
		.isString()
		.trim()
		.notEmpty()
		.withMessage('El ID de la región administrativa es requerido.')
]
