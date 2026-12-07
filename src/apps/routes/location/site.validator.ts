import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const nameSchema = body('name').isString().trim().notEmpty().withMessage('El nombre del sitio es requerido.')
const addressSchema = body('address').isString().trim().notEmpty().withMessage('La dirección del sitio es requerida.')
const cityIdSchema = body('cityId').isUUID().withMessage('El ID de la ciudad es requerido y debe ser un UUID válido.')

export const postSiteSchema = [nameSchema, addressSchema, cityIdSchema]
export const patchSiteSchema = [
	...idParamSchema,
	nameSchema.optional(),
	addressSchema.optional(),
	cityIdSchema.optional()
]
