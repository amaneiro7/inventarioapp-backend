import { body, param } from 'express-validator'

export const operatingSystemIdParamSchema = [
	param('id').isString().trim().notEmpty().withMessage('El ID de la versión del sistema operativo es requerido.')
]

export const postOperatingSystemSchema = [
	body('name')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('El nombre de la versión del sistema operativo es requerido.'),
	body('operatingSystemFamilyId')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('El ID de la familia de sistema operativo es requerido.'),
	body('buildNumber').isString().trim().optional({ nullable: true }),
	body('version').isString().trim().optional({ nullable: true })
]

export const patchOperatingSystemSchema = [
	...operatingSystemIdParamSchema,
	body('name')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('El nombre de la versión del sistema operativo no puede estar vacío.')
		.optional(),
	body('operatingSystemFamilyId')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('El ID de la familia de sistema operativo no puede estar vacío.')
		.optional(),
	body('buildNumber').isString().trim().optional({ nullable: true }),
	body('version').isString().trim().optional({ nullable: true })
]
