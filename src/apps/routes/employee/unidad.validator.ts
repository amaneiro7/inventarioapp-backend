import { body } from 'express-validator'
import { idParamSchema, optimisticVersionBodySchema } from '../../Middleware/commonValidators'

const nameSchema = () => body('name').isString().trim().notEmpty().withMessage('El nombre de la unidad es requerido.')
const levelSchema = () =>
	body('level').isInt({ min: 1, max: 8 }).withMessage('El nivel jerárquico debe ser un entero entre 1 y 8.')
const sharedUnidadOptionalSchema = () => [
	body('centroDeCosto').isString().optional({ nullable: true }),
	body('codigoInterno').isString().optional({ nullable: true }),
	body('isUnitActive')
		.isBoolean()
		.withMessage('isUnitActive debe ser un valor booleano.')
		.optional({ nullable: true }),
	body('parentId')
		.isUUID()
		.withMessage('El ID de la unidad padre debe ser un UUID válido.')
		.optional({ nullable: true }),
	body('cargos').isArray().withMessage('cargos debe ser un arreglo de UUIDs.').optional(),
	body('cargos.*').isUUID().withMessage('Cada ID de cargo debe ser un UUID válido.')
]

export const postUnidadSchema = [nameSchema(), levelSchema(), ...sharedUnidadOptionalSchema()]

export const patchUnidadSchema = [
	...idParamSchema,
	nameSchema().optional(),
	levelSchema().optional(),
	...sharedUnidadOptionalSchema(),
	optimisticVersionBodySchema()
]
