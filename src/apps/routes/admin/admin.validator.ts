import { body } from 'express-validator'

export const clearCacheSchema = [
	body('pattern')
		.optional({ nullable: true })
		.isString()
		.trim()
		.withMessage('El patrón de caché debe ser una cadena de texto no vacía.'),
	body('patterns')
		.optional({ nullable: true })
		.isArray({ min: 1 })
		.withMessage('patterns debe ser un arreglo con al menos un patrón.'),
	body('patterns.*')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('Cada elemento de patterns debe ser una cadena de texto no vacía.')
]
