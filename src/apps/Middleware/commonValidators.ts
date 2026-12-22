import { param, query } from 'express-validator'

export const idParamSchema = [param('id').isUUID().withMessage('El ID en la URL debe ser un UUID válido.')]

export const stringIdParamSchema = [
	param('id').isString().trim().notEmpty().withMessage('El ID en la URL es requerido.')
]

export const dateRangeQuerySchema = [
	query('from').optional().isISO8601().withMessage('El parámetro "from" debe ser una fecha ISO 8601 válida.'),
	query('to')
		.optional()
		.isISO8601()
		.withMessage('El parámetro "to" debe ser una fecha ISO 8601 válida.')
		.custom((toValue, { req }) => {
			const fromValue = req.query?.from
			if (fromValue && typeof fromValue === 'string') {
				const fromDate = new Date(fromValue)
				const toDate = new Date(String(toValue))
				if (!Number.isNaN(fromDate.getTime()) && !Number.isNaN(toDate.getTime()) && fromDate > toDate) {
					throw new Error('La fecha "from" no puede ser mayor que la fecha "to".')
				}
			}
			return true
		})
]

export const uptimeQuerySchema = [...idParamSchema, ...dateRangeQuerySchema]
