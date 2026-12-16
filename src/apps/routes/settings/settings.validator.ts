import { body, param } from 'express-validator'

export const settingKeyParamSchema = [
	param('key').isString().trim().notEmpty().withMessage('La clave de configuración es requerida.')
]

export const patchSettingSchema = [
	...settingKeyParamSchema,
	body('value').exists().withMessage('El valor de la configuración es requerido.').isString()
]

export const patchSettingsBulkSchema = [
	body()
		.isArray({ min: 1 })
		.withMessage('El cuerpo debe ser un arreglo de configuraciones con al menos un elemento.'),
	body('*.key').isString().trim().notEmpty().withMessage('Cada configuración debe incluir una clave válida.'),
	body('*.value').exists().withMessage('Cada configuración debe incluir un valor.').isString()
]
