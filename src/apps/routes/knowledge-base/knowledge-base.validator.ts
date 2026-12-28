import { type NextFunction, type Request, type Response } from 'express'
import { body } from 'express-validator'
import { idParamSchema, optimisticVersionBodySchema } from '../../Middleware/commonValidators'
import {
	ManualFormatEnum,
	ManualStatusEnum,
	ManualTypeEnum
} from '../../../Contexts/KnowledgeBase/Manual/domain/entity/Manual.dto'
import {
	KnownErrorSeverityEnum,
	KnownErrorStatusEnum
} from '../../../Contexts/KnowledgeBase/KnownError/domain/entity/KnownError.dto'

const RELATION_ARRAY_FIELDS = ['categoryIds', 'modelIds', 'softwareIds', 'operatingSystemFamilyIds'] as const

export const parseManualMultipartBody = (req: Request, _res: Response, next: NextFunction): void => {
	if (!req.body || typeof req.body !== 'object') {
		next()
		return
	}

	const bodyObj = req.body as Record<string, unknown>

	for (const field of RELATION_ARRAY_FIELDS) {
		const raw = bodyObj[field]
		if (raw === undefined) continue
		if (typeof raw === 'string') {
			const trimmed = raw.trim()
			if (trimmed === '') {
				bodyObj[field] = []
			} else if (trimmed.startsWith('[')) {
				try {
					bodyObj[field] = JSON.parse(trimmed)
				} catch {
					// Keep invalid string so express-validator reports isArray error
				}
			} else {
				bodyObj[field] = [trimmed]
			}
		}
	}

	if (typeof bodyObj.removeFile === 'string') {
		if (bodyObj.removeFile === 'true') bodyObj.removeFile = true
		else if (bodyObj.removeFile === 'false') bodyObj.removeFile = false
	}

	next()
}

const manualRelationValidators = [
	body('categoryIds').isArray().withMessage('categoryIds debe ser un arreglo.').optional(),
	body('categoryIds.*')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('Cada categoryId debe ser un identificador válido.')
		.optional(),
	body('modelIds').isArray().withMessage('modelIds debe ser un arreglo.').optional(),
	body('modelIds.*').isUUID().withMessage('Cada modelId debe ser un UUID válido.').optional(),
	body('softwareIds').isArray().withMessage('softwareIds debe ser un arreglo.').optional(),
	body('softwareIds.*').isUUID().withMessage('Cada softwareId debe ser un UUID válido.').optional(),
	body('operatingSystemFamilyIds').isArray().withMessage('operatingSystemFamilyIds debe ser un arreglo.').optional(),
	body('operatingSystemFamilyIds.*')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('Cada operatingSystemFamilyId debe ser un identificador válido.')
		.optional()
]

const knownErrorRelationValidators = [
	body('categoryIds').isArray().withMessage('categoryIds debe ser un arreglo.').optional(),
	body('categoryIds.*')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('Cada categoryId debe ser un identificador válido.')
		.optional(),
	body('modelIds').isArray().withMessage('modelIds debe ser un arreglo.').optional(),
	body('modelIds.*').isUUID().withMessage('Cada modelId debe ser un UUID válido.').optional(),
	body('softwareIds').isArray().withMessage('softwareIds debe ser un arreglo.').optional(),
	body('softwareIds.*').isUUID().withMessage('Cada softwareId debe ser un UUID válido.').optional(),
	body('operatingSystemFamilyIds').isArray().withMessage('operatingSystemFamilyIds debe ser un arreglo.').optional(),
	body('operatingSystemFamilyIds.*')
		.isString()
		.trim()
		.notEmpty()
		.withMessage('Cada operatingSystemFamilyId debe ser un identificador válido.')
		.optional()
]

export const postManualSchema = [
	body('title')
		.isString()
		.trim()
		.isLength({ min: 3, max: 200 })
		.withMessage('El título del manual debe tener entre 3 y 200 caracteres.'),
	body('slug')
		.isString()
		.trim()
		.isLength({ min: 3, max: 220 })
		.withMessage('El slug debe tener entre 3 y 220 caracteres.')
		.optional({ nullable: true }),
	body('summary')
		.isString()
		.isLength({ max: 500 })
		.withMessage('El resumen no puede superar los 500 caracteres.')
		.optional({ nullable: true }),
	body('manualType').isIn(Object.values(ManualTypeEnum)).withMessage('El tipo de manual no es válido.'),
	body('format').isIn(Object.values(ManualFormatEnum)).withMessage('El formato del manual no es válido.'),
	body('content').isString().optional({ nullable: true }),
	body('documentVersion')
		.isString()
		.trim()
		.isLength({ min: 1, max: 30 })
		.withMessage('La versión del documento debe tener entre 1 y 30 caracteres.')
		.optional(),
	body('status').isIn(Object.values(ManualStatusEnum)).withMessage('El estado del manual no es válido.').optional(),
	...manualRelationValidators
]

export const patchManualSchema = [
	...idParamSchema,
	body('title')
		.isString()
		.trim()
		.isLength({ min: 3, max: 200 })
		.withMessage('El título del manual debe tener entre 3 y 200 caracteres.')
		.optional(),
	body('slug')
		.isString()
		.trim()
		.isLength({ min: 3, max: 220 })
		.withMessage('El slug debe tener entre 3 y 220 caracteres.')
		.optional(),
	body('summary')
		.isString()
		.isLength({ max: 500 })
		.withMessage('El resumen no puede superar los 500 caracteres.')
		.optional({ nullable: true }),
	body('manualType').isIn(Object.values(ManualTypeEnum)).withMessage('El tipo de manual no es válido.').optional(),
	body('format').isIn(Object.values(ManualFormatEnum)).withMessage('El formato del manual no es válido.').optional(),
	body('content').isString().optional({ nullable: true }),
	body('documentVersion')
		.isString()
		.trim()
		.isLength({ min: 1, max: 30 })
		.withMessage('La versión del documento debe tener entre 1 y 30 caracteres.')
		.optional(),
	body('status').isIn(Object.values(ManualStatusEnum)).withMessage('El estado del manual no es válido.').optional(),
	body('removeFile').isBoolean().withMessage('removeFile debe ser booleano.').optional(),
	optimisticVersionBodySchema(),
	...manualRelationValidators
]

export const publishManualSchema = [
	...idParamSchema,
	body('status').isIn(Object.values(ManualStatusEnum)).withMessage('El estado del manual no es válido.').optional()
]

export const postKnownErrorSchema = [
	body('code')
		.isString()
		.trim()
		.isLength({ min: 2, max: 50 })
		.withMessage('El código del error conocido debe tener entre 2 y 50 caracteres.'),
	body('technicalCode')
		.isString()
		.isLength({ max: 100 })
		.withMessage('technicalCode no puede superar los 100 caracteres.')
		.optional({ nullable: true }),
	body('title')
		.isString()
		.trim()
		.isLength({ min: 3, max: 200 })
		.withMessage('El título del error conocido debe tener entre 3 y 200 caracteres.'),
	body('symptoms')
		.isString()
		.trim()
		.isLength({ min: 5 })
		.withMessage('Los síntomas deben tener al menos 5 caracteres.'),
	body('rootCause').isString().optional({ nullable: true }),
	body('resolutionSteps')
		.isString()
		.trim()
		.isLength({ min: 5 })
		.withMessage('Los pasos de resolución deben tener al menos 5 caracteres.'),
	body('workaround').isString().optional({ nullable: true }),
	body('severity').isIn(Object.values(KnownErrorSeverityEnum)).withMessage('La severidad no es válida.'),
	body('status')
		.isIn(Object.values(KnownErrorStatusEnum))
		.withMessage('El estado del error conocido no es válido.')
		.optional(),
	body('occurrenceCount')
		.isInt({ min: 0 })
		.withMessage('occurrenceCount debe ser un entero mayor o igual a 0.')
		.optional(),
	...knownErrorRelationValidators
]

export const patchKnownErrorSchema = [
	...idParamSchema,
	body('code')
		.isString()
		.trim()
		.isLength({ min: 2, max: 50 })
		.withMessage('El código del error conocido debe tener entre 2 y 50 caracteres.')
		.optional(),
	body('technicalCode')
		.isString()
		.isLength({ max: 100 })
		.withMessage('technicalCode no puede superar los 100 caracteres.')
		.optional({ nullable: true }),
	body('title')
		.isString()
		.trim()
		.isLength({ min: 3, max: 200 })
		.withMessage('El título del error conocido debe tener entre 3 y 200 caracteres.')
		.optional(),
	body('symptoms')
		.isString()
		.trim()
		.isLength({ min: 5 })
		.withMessage('Los síntomas deben tener al menos 5 caracteres.')
		.optional(),
	body('rootCause').isString().optional({ nullable: true }),
	body('resolutionSteps')
		.isString()
		.trim()
		.isLength({ min: 5 })
		.withMessage('Los pasos de resolución deben tener al menos 5 caracteres.')
		.optional(),
	body('workaround').isString().optional({ nullable: true }),
	body('severity').isIn(Object.values(KnownErrorSeverityEnum)).withMessage('La severidad no es válida.').optional(),
	body('status')
		.isIn(Object.values(KnownErrorStatusEnum))
		.withMessage('El estado del error conocido no es válido.')
		.optional(),
	body('occurrenceCount')
		.isInt({ min: 0 })
		.withMessage('occurrenceCount debe ser un entero mayor o igual a 0.')
		.optional(),
	body('incrementOccurrence').isBoolean().withMessage('incrementOccurrence debe ser booleano.').optional(),
	optimisticVersionBodySchema(),
	...knownErrorRelationValidators
]

export const verifyKnownErrorSchema = [
	...idParamSchema,
	body('status')
		.isIn(Object.values(KnownErrorStatusEnum))
		.withMessage('El estado del error conocido no es válido.')
		.optional()
]
