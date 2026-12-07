import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const productCollectionSchema = body('productCollection')
	.isString()
	.trim()
	.notEmpty()
	.withMessage('La colección del procesador es requerida.')
const numberModelSchema = body('numberModel')
	.isString()
	.trim()
	.notEmpty()
	.withMessage('El número de modelo del procesador es requerido.')
const coresSchema = body('cores')
	.isInt({ min: 1, max: 32 })
	.withMessage('El número de núcleos debe ser un entero entre 1 y 32.')
const threadsSchema = body('threads').isBoolean().withMessage('El campo threads debe ser booleano.')
const frequencySchema = body('frequency').notEmpty().withMessage('La frecuencia del procesador es requerida.')

export const postProcessorSchema = [
	productCollectionSchema,
	numberModelSchema,
	coresSchema,
	threadsSchema,
	frequencySchema
]

export const patchProcessorSchema = [
	...idParamSchema,
	productCollectionSchema.optional(),
	numberModelSchema.optional(),
	coresSchema.optional(),
	threadsSchema.optional(),
	frequencySchema.optional()
]
