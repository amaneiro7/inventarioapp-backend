import { body, param } from 'express-validator'

const idParamSchema = param('id').isUUID().withMessage('El ID en la URL debe ser un UUID válido.')

const sharedOptionalBodySchema = [
	body('serial').isString().optional({ nullable: true }),
	body('activo').isString().optional({ nullable: true }),
	body('parentDeviceId')
		.isUUID()
		.withMessage('El ID del dispositivo padre debe ser un UUID válido.')
		.optional({ nullable: true }),
	body('peripheralIds').isArray().withMessage('peripheralIds debe ser un arreglo de IDs.').optional(),
	body('peripheralIds.*').isUUID().withMessage('Cada ID de periférico debe ser un UUID válido.')
]

export const postDeviceSchema = [
	body('id').isUUID().withMessage('El ID del dispositivo es requerido y debe ser un UUID.'),
	...sharedOptionalBodySchema
]
export const patchDeviceSchema = [
	idParamSchema,
	body('id').isUUID().withMessage('El ID del dispositivo debe ser un UUID.').optional(),
	...sharedOptionalBodySchema
]
export const deleteDeviceSchema = [idParamSchema]
