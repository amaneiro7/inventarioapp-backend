import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const nameSchema = body('name').isString().trim().notEmpty().withMessage('El nombre es requerido y debe ser un texto.')
const categoriesSchema = body('categories')
	.isArray({ min: 1 })
	.withMessage('Debe seleccionar al menos una categoría válida.')
const categoryItemSchema = body('categories.*')
	.isString()
	.trim()
	.notEmpty()
	.withMessage('Cada ID de categoría debe ser un identificador válido.')

export const postBrandSchema = [nameSchema, categoriesSchema, categoryItemSchema]
export const patchBrandSchema = [
	...idParamSchema,
	nameSchema.optional(),
	body('categories').optional().isArray().withMessage('Las categorías deben ser un arreglo válido.'),
	categoryItemSchema
]
