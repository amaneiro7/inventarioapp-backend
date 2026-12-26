import { randomUUID } from 'node:crypto'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import {
	TicketApproverStrategyEnum,
	TicketPriorityEnum,
	TicketRoutingModeEnum,
	TicketTypeEnum,
	TicketVisibilityScopeEnum
} from '../../domain/TicketEnums'
import type {
	CreateTicketAreaParams,
	CreateTicketCategoryParams,
	CreateTicketRoutingRuleParams,
	CreateTicketTemplateParams,
	TicketAreaDto,
	TicketCategoryDto,
	TicketRoutingRuleDto,
	TicketTemplateDto
} from './TicketCatalog.dto'

const TYPE_SET = new Set<string>(Object.values(TicketTypeEnum))
const PRIORITY_SET = new Set<string>(Object.values(TicketPriorityEnum))
const ROUTING_MODE_SET = new Set<string>(Object.values(TicketRoutingModeEnum))
const VISIBILITY_SET = new Set<string>(Object.values(TicketVisibilityScopeEnum))
const APPROVER_STRATEGY_SET = new Set<string>(Object.values(TicketApproverStrategyEnum))

function ensureNonEmpty(value: unknown, fieldLabel: string, maxLength: number): string {
	const text = String(value ?? '').trim()
	if (!text) {
		throw new InvalidArgumentError(`El campo ${fieldLabel} es obligatorio.`)
	}
	if (text.length > maxLength) {
		throw new InvalidArgumentError(`El campo ${fieldLabel} no puede exceder ${maxLength} caracteres.`)
	}
	return text
}

function ensureEnumValue<T extends string>(value: unknown, validSet: Set<string>, fieldLabel: string): T {
	const normalized = String(value ?? '')
		.trim()
		.toUpperCase()
	if (!validSet.has(normalized)) {
		throw new InvalidArgumentError(
			`Valor inválido para ${fieldLabel}: <${value}>. Valores permitidos: ${Array.from(validSet).join(', ')}.`
		)
	}
	return normalized as T
}

function ensurePositiveInt(value: unknown, fieldLabel: string): number {
	const parsed = Number(value)
	if (!Number.isInteger(parsed) || parsed <= 0) {
		throw new InvalidArgumentError(`El campo ${fieldLabel} debe ser un entero positivo.`)
	}
	return parsed
}

export class TicketArea {
	static create(params: CreateTicketAreaParams): TicketAreaDto {
		const name = ensureNonEmpty(params.name, 'name', 120)
		const code = ensureNonEmpty(params.code, 'code', 30).toUpperCase()
		if (!/^[A-Z0-9_-]+$/.test(code)) {
			throw new InvalidArgumentError(
				'El código del área solo admite letras mayúsculas, números, guión y guión bajo.'
			)
		}
		const now = new Date()
		return {
			id: randomUUID(),
			name,
			code,
			description: params.description?.trim() || null,
			icon: params.icon?.trim() || null,
			isActive: params.isActive ?? true,
			sortOrder: Number.isInteger(params.sortOrder) ? Number(params.sortOrder) : 0,
			version: 0,
			createdAt: now,
			updatedAt: now
		}
	}
}

export class TicketCategory {
	static create(params: CreateTicketCategoryParams): TicketCategoryDto {
		const areaId = ensureNonEmpty(params.areaId, 'areaId', 100)
		const name = ensureNonEmpty(params.name, 'name', 120)
		const now = new Date()
		return {
			id: randomUUID(),
			areaId,
			name,
			description: params.description?.trim() || null,
			isActive: params.isActive ?? true,
			sortOrder: Number.isInteger(params.sortOrder) ? Number(params.sortOrder) : 0,
			version: 0,
			createdAt: now,
			updatedAt: now
		}
	}
}

export class TicketTemplate {
	static validateBusinessRules(tpl: {
		firstResponseMinutes: number
		resolutionMinutes: number
		requiresApproval: boolean
		approverStrategy: TicketApproverStrategyEnum | null
		approverUnidadId: string | null
		approverUserId: string | null
	}): void {
		if (tpl.firstResponseMinutes > tpl.resolutionMinutes) {
			throw new InvalidArgumentError(
				'El tiempo de primera respuesta (firstResponseMinutes) no puede superar el tiempo de resolución (resolutionMinutes).'
			)
		}
		if (tpl.requiresApproval) {
			if (!tpl.approverStrategy) {
				throw new InvalidArgumentError('Cuando requiresApproval es true debe indicarse approverStrategy.')
			}
			if (tpl.approverStrategy === TicketApproverStrategyEnum.SPECIFIC_UNIT && !tpl.approverUnidadId) {
				throw new InvalidArgumentError(
					'Debe indicar approverUnidadId cuando approverStrategy es SPECIFIC_UNIT.'
				)
			}
			if (tpl.approverStrategy === TicketApproverStrategyEnum.SPECIFIC_USER && !tpl.approverUserId) {
				throw new InvalidArgumentError('Debe indicar approverUserId cuando approverStrategy es SPECIFIC_USER.')
			}
		}
	}

	static create(params: CreateTicketTemplateParams): TicketTemplateDto {
		const categoryId = ensureNonEmpty(params.categoryId, 'categoryId', 100)
		const name = ensureNonEmpty(params.name, 'name', 150)
		const type = ensureEnumValue<TicketTypeEnum>(params.type, TYPE_SET, 'type')
		const defaultPriority = ensureEnumValue<TicketPriorityEnum>(
			params.defaultPriority,
			PRIORITY_SET,
			'defaultPriority'
		)
		const routingMode = ensureEnumValue<TicketRoutingModeEnum>(params.routingMode, ROUTING_MODE_SET, 'routingMode')
		const visibilityScope = ensureEnumValue<TicketVisibilityScopeEnum>(
			params.visibilityScope ?? TicketVisibilityScopeEnum.ALL_USERS,
			VISIBILITY_SET,
			'visibilityScope'
		)
		const firstResponseMinutes = ensurePositiveInt(params.firstResponseMinutes, 'firstResponseMinutes')
		const resolutionMinutes = ensurePositiveInt(params.resolutionMinutes, 'resolutionMinutes')

		const requiresApproval = Boolean(params.requiresApproval)
		const approverStrategy = requiresApproval
			? ensureEnumValue<TicketApproverStrategyEnum>(
					params.approverStrategy,
					APPROVER_STRATEGY_SET,
					'approverStrategy'
				)
			: params.approverStrategy
				? ensureEnumValue<TicketApproverStrategyEnum>(
						params.approverStrategy,
						APPROVER_STRATEGY_SET,
						'approverStrategy'
					)
				: null

		const approverUnidadId = params.approverUnidadId?.trim() || null
		const approverUserId = params.approverUserId?.trim() || null

		this.validateBusinessRules({
			firstResponseMinutes,
			resolutionMinutes,
			requiresApproval,
			approverStrategy,
			approverUnidadId,
			approverUserId
		})

		const now = new Date()
		return {
			id: randomUUID(),
			categoryId,
			name,
			description: params.description?.trim() || null,
			type,
			defaultPriority,
			firstResponseMinutes,
			resolutionMinutes,
			routingMode,
			defaultUnidadId: params.defaultUnidadId?.trim() || null,
			allowFirstContactResolution: Boolean(params.allowFirstContactResolution),
			requiresApproval,
			approverStrategy,
			approverUnidadId,
			approverUserId,
			visibilityScope,
			allowedCreatorUnidadIds: Array.isArray(params.allowedCreatorUnidadIds)
				? [...new Set(params.allowedCreatorUnidadIds.filter(Boolean))]
				: [],
			requiresDevice: Boolean(params.requiresDevice),
			requiresLocation: params.requiresLocation ?? true,
			formSchema: Array.isArray(params.formSchema) ? params.formSchema : [],
			defaultChecklist: Array.isArray(params.defaultChecklist)
				? params.defaultChecklist.map(item => String(item).trim()).filter(Boolean)
				: [],
			suggestedManualIds: Array.isArray(params.suggestedManualIds)
				? [...new Set(params.suggestedManualIds.filter(Boolean))]
				: [],
			suggestedKnownErrorIds: Array.isArray(params.suggestedKnownErrorIds)
				? [...new Set(params.suggestedKnownErrorIds.filter(Boolean))]
				: [],
			isActive: params.isActive ?? true,
			sortOrder: Number.isInteger(params.sortOrder) ? Number(params.sortOrder) : 0,
			version: 0,
			createdAt: now,
			updatedAt: now
		}
	}
}

export class TicketRoutingRule {
	static validateRule(rule: {
		areaId: string | null
		templateId: string | null
		regionId: string | null
		administrativeRegionId: string | null
		targetUnidadId: string
	}): void {
		if (!rule.areaId && !rule.templateId) {
			throw new InvalidArgumentError('La regla debe especificar al menos areaId o templateId.')
		}
		if (!rule.regionId && !rule.administrativeRegionId) {
			throw new InvalidArgumentError('La regla debe especificar al menos regionId o administrativeRegionId.')
		}
		if (!rule.targetUnidadId) {
			throw new InvalidArgumentError('El campo targetUnidadId es obligatorio.')
		}
	}

	static create(params: CreateTicketRoutingRuleParams): TicketRoutingRuleDto {
		const targetUnidadId = ensureNonEmpty(params.targetUnidadId, 'targetUnidadId', 100)
		const rule: TicketRoutingRuleDto = {
			id: randomUUID(),
			areaId: params.areaId?.trim() || null,
			templateId: params.templateId?.trim() || null,
			regionId: params.regionId?.trim() || null,
			administrativeRegionId: params.administrativeRegionId?.trim() || null,
			targetUnidadId,
			priority: Number.isInteger(params.priority) ? Number(params.priority) : 10,
			isActive: params.isActive ?? true,
			createdAt: new Date(),
			updatedAt: new Date()
		}
		this.validateRule(rule)
		return rule
	}
}
