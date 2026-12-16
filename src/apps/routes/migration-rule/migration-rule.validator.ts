import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const minRamGbSchema = () =>
	body('minRamGb').isInt({ min: 1 }).withMessage('minRamGb debe ser un número entero positivo.')
const minDiskGbSchema = () =>
	body('minDiskGb').isInt({ min: 1 }).withMessage('minDiskGb debe ser un número entero positivo.')
const approvedProcessorsSchema = () => [
	body('approvedProcessors').isArray().withMessage('approvedProcessors debe ser un arreglo de UUIDs.'),
	body('approvedProcessors.*').isUUID().withMessage('Cada ID de procesador aprobado debe ser un UUID válido.')
]
const approvedOperatingSystemsSchema = () => [
	body('approvedOperatingSystems').isArray().withMessage('approvedOperatingSystems debe ser un arreglo de IDs.'),
	body('approvedOperatingSystems.*')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('Cada ID de sistema operativo aprobado debe ser válido.')
]
const isActiveSchema = () => body('isActive').isBoolean().withMessage('isActive debe ser un valor booleano.').optional()

export const postMigrationRuleSchema = [
	minRamGbSchema(),
	minDiskGbSchema(),
	...approvedProcessorsSchema(),
	...approvedOperatingSystemsSchema(),
	isActiveSchema()
]

export const patchMigrationRuleSchema = [
	...idParamSchema,
	minRamGbSchema().optional(),
	minDiskGbSchema().optional(),
	body('approvedProcessors').isArray().withMessage('approvedProcessors debe ser un arreglo de UUIDs.').optional(),
	body('approvedProcessors.*').isUUID().withMessage('Cada ID de procesador aprobado debe ser un UUID válido.'),
	body('approvedOperatingSystems')
		.isArray()
		.withMessage('approvedOperatingSystems debe ser un arreglo de IDs.')
		.optional(),
	body('approvedOperatingSystems.*')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('Cada ID de sistema operativo aprobado debe ser válido.'),
	isActiveSchema()
]
