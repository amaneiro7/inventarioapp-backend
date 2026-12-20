import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const statusIdSchema = () => body('statusId').isString().trim().notEmpty().withMessage('El ID del estado es requerido.')
const categoryIdSchema = () =>
	body('categoryId').isString().trim().notEmpty().withMessage('El ID de la categoría es requerido.')
const brandIdSchema = () => body('brandId').isUUID().withMessage('El ID de la marca debe ser un UUID válido.')
const modelIdSchema = () => body('modelId').isUUID().withMessage('El ID del modelo debe ser un UUID válido.')

const sharedOptionalBodySchema = () => [
	body('serial').isString().optional({ nullable: true }),
	body('activo').isString().optional({ nullable: true }),
	body('locationId')
		.isUUID()
		.withMessage('El ID de la ubicación debe ser un UUID válido.')
		.optional({ nullable: true }),
	body('employeeId').isUUID().withMessage('El ID del empleado debe ser un UUID válido.').optional({ nullable: true }),
	body('observation').isString().optional({ nullable: true }),
	body('stockNumber').isString().optional({ nullable: true }),
	body('parentDeviceId')
		.isUUID()
		.withMessage('El ID del dispositivo padre debe ser un UUID válido.')
		.optional({ nullable: true }),
	body('peripheralIds').isArray().withMessage('peripheralIds debe ser un arreglo de IDs.').optional(),
	body('peripheralIds.*').isUUID().withMessage('Cada ID de periférico debe ser un UUID válido.')
]

export const postDeviceSchema = [
	body('id').isUUID().withMessage('El ID del dispositivo debe ser un UUID válido.').optional(),
	statusIdSchema(),
	categoryIdSchema(),
	brandIdSchema(),
	modelIdSchema(),
	...sharedOptionalBodySchema()
]

export const patchDeviceSchema = [
	...idParamSchema,
	body('id').isUUID().withMessage('El ID del dispositivo debe ser un UUID válido.').optional(),
	statusIdSchema().optional(),
	categoryIdSchema().optional(),
	brandIdSchema().optional(),
	modelIdSchema().optional(),
	body('version').isInt({ min: 0 }).withMessage('La versión debe ser un número entero mayor o igual a 0.').optional(),
	...sharedOptionalBodySchema()
]

export const deleteDeviceSchema = [...idParamSchema]
