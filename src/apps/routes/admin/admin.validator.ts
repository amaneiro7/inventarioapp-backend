import { body } from 'express-validator'

export const clearCacheSchema = [
	body('pattern')
		.optional({ nullable: true })
		.isString()
		.trim()
		.withMessage('El patrón de caché debe ser una cadena de texto no vacía.')
]
