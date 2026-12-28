import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const nameSchema = body('name').isString().trim().notEmpty().withMessage('El nombre del sitio es requerido.')
const addressSchema = body('address').isString().trim().notEmpty().withMessage('La dirección del sitio es requerida.')
const cityIdSchema = body('cityId').isUUID().withMessage('El ID de la ciudad es requerido y debe ser un UUID válido.')

const latitudeSchema = body('latitude')
	.optional({ values: 'null' })
	.custom(value => {
		if (typeof value !== 'number' || !Number.isFinite(value) || value < -90 || value > 90) {
			throw new Error('La latitud debe ser un número finito entre -90 y 90.')
		}
		return true
	})

const longitudeSchema = body('longitude')
	.optional({ values: 'null' })
	.custom(value => {
		if (typeof value !== 'number' || !Number.isFinite(value) || value < -180 || value > 180) {
			throw new Error('La longitud debe ser un número finito entre -180 y 180.')
		}
		return true
	})

export const postSiteSchema = [nameSchema, addressSchema, cityIdSchema, latitudeSchema, longitudeSchema]
export const patchSiteSchema = [
	...idParamSchema,
	nameSchema.optional(),
	addressSchema.optional(),
	cityIdSchema.optional(),
	latitudeSchema,
	longitudeSchema
]
