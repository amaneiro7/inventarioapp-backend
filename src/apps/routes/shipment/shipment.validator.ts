import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

export const postShipmentSchema = [
	body('origin').isUUID().withMessage('El ID del sitio de origen debe ser un UUID válido.'),
	body('destination').isUUID().withMessage('El ID del sitio de destino debe ser un UUID válido.'),
	body('shipmentDate').isISO8601().withMessage('shipmentDate debe ser una fecha ISO 8601 válida.'),
	body('deliveryDate')
		.optional({ nullable: true })
		.isISO8601()
		.withMessage('deliveryDate debe ser una fecha ISO 8601 válida.'),
	body('receivedBy').optional({ nullable: true }).isUUID().withMessage('El ID del receptor debe ser un UUID válido.'),
	body('trackingNumber').isString().optional({ nullable: true }),
	body('observation').isString().optional({ nullable: true }),
	body('status').isString().trim().notEmpty().withMessage('El estado del envío es requerido.'),
	body('reason').isString().trim().notEmpty().withMessage('El motivo del envío es requerido.'),
	body('deviceIds').isArray().withMessage('deviceIds debe ser un arreglo de UUIDs.'),
	body('deviceIds.*').isUUID().withMessage('Cada ID de dispositivo debe ser un UUID válido.')
]

export const patchShipmentSchema = [
	...idParamSchema,
	body('destination').optional().isUUID().withMessage('El ID del sitio de destino debe ser un UUID válido.'),
	body('deliveryDate')
		.optional({ nullable: true })
		.isISO8601()
		.withMessage('deliveryDate debe ser una fecha ISO 8601 válida.'),
	body('receivedBy').optional({ nullable: true }).isUUID().withMessage('El ID del receptor debe ser un UUID válido.'),
	body('trackingNumber').isString().optional({ nullable: true }),
	body('observation').isString().optional({ nullable: true }),
	body('status').optional().isString().trim().notEmpty().withMessage('El estado del envío debe ser válido.')
]
