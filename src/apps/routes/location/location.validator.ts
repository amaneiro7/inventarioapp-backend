import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'

const nameSchema = () =>
	body('name').isString().trim().notEmpty().withMessage('El nombre de la ubicación es requerido.')
const typeOfSiteIdSchema = () =>
	body('typeOfSiteId').isString().trim().notEmpty().withMessage('El tipo de sitio es requerido.')
const siteIdSchema = () => body('siteId').isUUID().withMessage('El ID del sitio debe ser un UUID válido.')
const locationStatusIdSchema = () =>
	body('locationStatusId').isString().trim().notEmpty().withMessage('El estatus de la ubicación es requerido.')

const sharedLocationOptionalSchema = () => [
	body('subnet').isString().optional({ nullable: true }),
	body('agencyClassification').isString().optional({ nullable: true }),
	body('isplinks').isArray().withMessage('isplinks debe ser un arreglo de UUIDs.').optional(),
	body('isplinks.*').isUUID().withMessage('Cada ID de enlace ISP debe ser un UUID válido.')
]

export const postLocationSchema = [
	nameSchema(),
	typeOfSiteIdSchema(),
	siteIdSchema(),
	locationStatusIdSchema(),
	...sharedLocationOptionalSchema()
]

export const patchLocationSchema = [
	...idParamSchema,
	nameSchema().optional(),
	typeOfSiteIdSchema().optional(),
	siteIdSchema().optional(),
	locationStatusIdSchema().optional(),
	body('version').isInt({ min: 0 }).withMessage('La versión debe ser un número entero mayor o igual a 0.').optional(),
	...sharedLocationOptionalSchema()
]
