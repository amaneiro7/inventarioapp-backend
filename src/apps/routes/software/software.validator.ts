import { body } from 'express-validator'
import { idParamSchema } from '../../Middleware/commonValidators'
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
	body('compatibleOsFamilies.*').isString().trim().notEmpty().optional()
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
	body('notes').isString().optional({ nullable: true })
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
