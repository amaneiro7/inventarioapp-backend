import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const nameSchema = () =>
	body('name').isString().trim().notEmpty().withMessage('El nombre del modelo/serie es requerido.')
const categoryIdSchema = () =>
	body('categoryId').isString().trim().notEmpty().withMessage('El ID de la categoría es requerido.')
const brandIdSchema = () => body('brandId').isUUID().withMessage('El ID de la marca debe ser un UUID válido.')
const sharedOptionalModelSeriesSchema = () => [
	body('generic').isBoolean().withMessage('generic debe ser un valor booleano.').optional(),
	body('processors').isArray().withMessage('processors debe ser un arreglo de UUIDs.').optional(),
	body('processors.*').isUUID().withMessage('Cada ID de procesador debe ser un UUID válido.')
]

export const postModelSeriesSchema = [
	nameSchema(),
	categoryIdSchema(),
	brandIdSchema(),
	...sharedOptionalModelSeriesSchema()
]

export const patchModelSeriesSchema = [
	...idParamSchema,
	nameSchema().optional(),
	categoryIdSchema().optional(),
	brandIdSchema().optional(),
	...sharedOptionalModelSeriesSchema()
]
