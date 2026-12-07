import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const nameSchema = body('name').isString().trim().notEmpty().withMessage('El nombre es requerido.')
const stateIdSchema = body('stateId').isString().trim().notEmpty().withMessage('El ID del estado es requerido.')

export const postCitySchema = [nameSchema, stateIdSchema]
export const patchCitySchema = [...idParamSchema, nameSchema.optional(), stateIdSchema.optional()]
