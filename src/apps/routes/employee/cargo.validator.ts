import { body } from 'express-validator'
import { idParamSchema, optimisticVersionBodySchema } from '../../Middleware/commonValidators'

const nameSchema = body('name').isString().trim().notEmpty().withMessage('El nombre del cargo es requerido.')
const unidadesSchema = body('unidades')
	.optional()
	.isArray()
	.withMessage('Las unidades deben enviarse en un arreglo de UUIDs.')
const unidadItemSchema = body('unidades.*').isUUID().withMessage('Cada ID de unidad debe ser un UUID válido.')

export const postCargoSchema = [nameSchema, unidadesSchema, unidadItemSchema]
export const patchCargoSchema = [
	...idParamSchema,
	nameSchema.optional(),
	unidadesSchema,
	unidadItemSchema,
	optimisticVersionBodySchema()
]
