import { body, param, query } from 'express-validator'
import { idParamSchema, optimisticVersionBodySchema } from '../../Middleware/commonValidators'
import {
	SoftwareApprovalStatusEnum,
	SoftwareLicenseModelEnum,
	SoftwareTypeEnum
} from '../../../Contexts/Software/Software/domain/entity/Software.dto'
import { SoftwareLicenseStatusEnum } from '../../../Contexts/Software/SoftwareLicense/domain/entity/SoftwareLicense.dto'
import { SoftwareAssignmentStatusEnum } from '../../../Contexts/Software/SoftwareAssignment/domain/entity/SoftwareAssignment.dto'

const softwareNameSchema = () =>
	body('name').isString().trim().notEmpty().withMessage('El nombre del software es requerido.')
const softwarePublisherSchema = () =>
	body('publisher').isString().trim().notEmpty().withMessage('El fabricante (publisher) es requerido.')
const softwareTypeSchema = () =>
	body('softwareType').isIn(Object.values(SoftwareTypeEnum)).withMessage('El tipo de software no es válido.')
const licenseModelSchema = () =>
	body('licenseModel')
		.isIn(Object.values(SoftwareLicenseModelEnum))
		.withMessage('El modelo de licenciamiento no es válido.')
const approvalStatusSchema = () =>
	body('approvalStatus')
		.isIn(Object.values(SoftwareApprovalStatusEnum))
		.withMessage('El estado de aprobación no es válido.')

export const postSoftwareSchema = [
	softwareNameSchema(),
	softwarePublisherSchema(),
	softwareTypeSchema(),
	licenseModelSchema(),
	approvalStatusSchema().optional(),
	body('officialUrl').isURL().withMessage('officialUrl debe ser una URL válida.').optional({ nullable: true }),
	body('description').isString().optional({ nullable: true }),
	body('isActive').isBoolean().withMessage('isActive debe ser booleano.').optional(),
	body('compatibleOsFamilies').isArray().withMessage('compatibleOsFamilies debe ser un arreglo.').optional(),
	body('compatibleOsFamilies.*').isString().trim().notEmpty().optional()
]

export const patchSoftwareSchema = [
	...idParamSchema,
	softwareNameSchema().optional(),
	softwarePublisherSchema().optional(),
	softwareTypeSchema().optional(),
	licenseModelSchema().optional(),
	approvalStatusSchema().optional(),
	body('officialUrl').isURL().withMessage('officialUrl debe ser una URL válida.').optional({ nullable: true }),
	body('description').isString().optional({ nullable: true }),
	body('isActive').isBoolean().withMessage('isActive debe ser booleano.').optional(),
	body('compatibleOsFamilies').isArray().withMessage('compatibleOsFamilies debe ser un arreglo.').optional(),
	body('compatibleOsFamilies.*').isString().trim().notEmpty().optional(),
	optimisticVersionBodySchema()
]

export const postSoftwareLicenseSchema = [
	body('softwareId').isUUID().withMessage('softwareId debe ser un UUID válido.'),
	body('licenseKey').isString().optional({ nullable: true }),
	body('contractCode').isString().optional({ nullable: true }),
	body('totalSeats')
		.isInt({ min: 1 })
		.withMessage('totalSeats debe ser un entero positivo.')
		.optional({ nullable: true }),
	body('purchaseDate')
		.isISO8601()
		.withMessage('purchaseDate debe tener formato YYYY-MM-DD.')
		.optional({ nullable: true }),
	body('expirationDate')
		.isISO8601()
		.withMessage('expirationDate debe tener formato YYYY-MM-DD.')
		.optional({ nullable: true }),
	body('status')
		.isIn(Object.values(SoftwareLicenseStatusEnum))
		.withMessage('El estado de la licencia no es válido.')
		.optional(),
	body('notes').isString().optional({ nullable: true })
]

export const patchSoftwareLicenseSchema = [
	...idParamSchema,
	body('licenseKey').isString().optional({ nullable: true }),
	body('contractCode').isString().optional({ nullable: true }),
	body('totalSeats')
		.isInt({ min: 1 })
		.withMessage('totalSeats debe ser un entero positivo.')
		.optional({ nullable: true }),
	body('purchaseDate')
		.isISO8601()
		.withMessage('purchaseDate debe tener formato YYYY-MM-DD.')
		.optional({ nullable: true }),
	body('expirationDate')
		.isISO8601()
		.withMessage('expirationDate debe tener formato YYYY-MM-DD.')
		.optional({ nullable: true }),
	body('status')
		.isIn(Object.values(SoftwareLicenseStatusEnum))
		.withMessage('El estado de la licencia no es válido.')
		.optional(),
	body('notes').isString().optional({ nullable: true }),
	optimisticVersionBodySchema()
]

export const postSoftwareAssignmentSchema = [
	body('softwareId').isUUID().withMessage('softwareId debe ser un UUID válido.'),
	body('softwareLicenseId')
		.isUUID()
		.withMessage('softwareLicenseId debe ser un UUID válido.')
		.optional({ nullable: true }),
	body('deviceId').isUUID().withMessage('deviceId debe ser un UUID válido.').optional({ nullable: true }),
	body('employeeId').isUUID().withMessage('employeeId debe ser un UUID válido.').optional({ nullable: true }),
	body('installedVersion').isString().optional({ nullable: true }),
	body('notes').isString().optional({ nullable: true })
]

export const unassignSoftwareSchema = [
	...idParamSchema,
	body('status')
		.isIn([SoftwareAssignmentStatusEnum.UNINSTALLED, SoftwareAssignmentStatusEnum.REVOKED])
		.withMessage('El estado debe ser UNINSTALLED o REVOKED.')
		.optional(),
	body('notes').isString().optional({ nullable: true })
]

const profileItemsSchema = (required: boolean) => {
	const base = body('items').isArray({ min: 1 }).withMessage('items debe ser un arreglo con al menos un software.')
	return [
		required ? base : base.optional(),
		body('items.*.softwareId').isUUID().withMessage('Cada softwareId del perfil debe ser un UUID válido.'),
		body('items.*.defaultLicenseId')
			.isUUID()
			.withMessage('defaultLicenseId debe ser un UUID válido.')
			.optional({ nullable: true }),
		body('items.*.isRequired').isBoolean().optional(),
		body('items.*.notes').isString().optional({ nullable: true })
	]
}

export const postSoftwareProfileSchema = [
	body('name')
		.isString()
		.trim()
		.isLength({ min: 2, max: 150 })
		.withMessage('El nombre del perfil debe tener entre 2 y 150 caracteres.'),
	body('description').isString().optional({ nullable: true }),
	body('isBaseDefault').isBoolean().optional(),
	body('isActive').isBoolean().optional(),
	body('cargoIds').isArray().optional(),
	body('cargoIds.*').isUUID().withMessage('Cada cargoId debe ser un UUID válido.').optional(),
	body('categoryIds').isArray().optional(),
	body('categoryIds.*').isString().trim().notEmpty().optional(),
	...profileItemsSchema(true)
]

export const patchSoftwareProfileSchema = [
	...idParamSchema,
	body('name')
		.isString()
		.trim()
		.isLength({ min: 2, max: 150 })
		.withMessage('El nombre del perfil debe tener entre 2 y 150 caracteres.')
		.optional(),
	body('description').isString().optional({ nullable: true }),
	body('isBaseDefault').isBoolean().optional(),
	body('isActive').isBoolean().optional(),
	body('cargoIds').isArray().optional(),
	body('cargoIds.*').isUUID().withMessage('Cada cargoId debe ser un UUID válido.').optional(),
	body('categoryIds').isArray().optional(),
	body('categoryIds.*').isString().trim().notEmpty().optional(),
	optimisticVersionBodySchema(),
	...profileItemsSchema(false)
]

export const deviceIdParamSchema = [
	param('deviceId').isUUID().withMessage('deviceId en la URL debe ser un UUID válido.')
]

export const applySoftwareProfileSchema = [
	...deviceIdParamSchema,
	body('profileIds').isArray({ min: 1 }).withMessage('profileIds debe ser un arreglo de UUIDs.').optional(),
	body('profileIds.*').isUUID().withMessage('Cada profileId debe ser un UUID válido.').optional(),
	body('onlyRequired').isBoolean().optional()
]

export const pendingSoftwareDevicesQuerySchema = [
	query('softwareId').isUUID().withMessage('softwareId debe ser un UUID válido.').optional(),
	query('softwareType').isIn(Object.values(SoftwareTypeEnum)).withMessage('softwareType no es válido.').optional(),
	query('locationId').isUUID().withMessage('locationId debe ser un UUID válido.').optional(),
	query('page').isInt({ min: 1 }).withMessage('page debe ser un entero mayor o igual a 1.').optional(),
	query('pageSize').isInt({ min: 1, max: 100 }).withMessage('pageSize debe ser un entero entre 1 y 100.').optional(),
	query('search')
		.isString()
		.isLength({ max: 100 })
		.withMessage('search debe tener máximo 100 caracteres.')
		.optional(),
	query('categoryIds').isString().optional(),
	query('statusIds').isString().optional()
]
