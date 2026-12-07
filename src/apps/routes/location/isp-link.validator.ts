import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const nameSchema = body('name').isString().trim().notEmpty().withMessage('El nombre del ISP Link es requerido.')

export const postISPLinkSchema = [nameSchema]
export const patchISPLinkSchema = [...idParamSchema, nameSchema.optional()]
