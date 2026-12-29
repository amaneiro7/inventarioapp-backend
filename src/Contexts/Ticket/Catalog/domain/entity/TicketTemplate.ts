import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { UnidadId } from '../../../../employee/Unidad/domain/valueObject/UnidadId'
import { UserId } from '../../../../User/user/domain/valueObject/UserId'
import { TicketApproverStrategyEnum, TicketVisibilityScopeEnum } from '../../../domain/TicketEnums'
import { TicketType } from '../../../Ticket/domain/valueObject/TicketType'
import { TicketPriority } from '../../../Ticket/domain/valueObject/TicketPriority'
import { TicketTemplateId } from '../valueObject/TicketTemplateId'
import { TicketCategoryId } from '../valueObject/TicketCategoryId'
import { TicketTemplateName } from '../valueObject/TicketTemplateName'
import { TicketSlaMinutes } from '../valueObject/TicketSlaMinutes'
import { TicketRoutingMode } from '../valueObject/TicketRoutingMode'
import { TicketVisibilityScope } from '../valueObject/TicketVisibilityScope'
import { TicketApproverStrategy } from '../valueObject/TicketApproverStrategy'
import { TicketSortOrder } from '../valueObject/TicketSortOrder'
import { TicketTemplateCreatedDomainEvent } from '../event/TicketCatalogEvents'
import type { CreateTicketTemplateParams, TicketFormFieldSchema, TicketTemplateDto } from './TicketCatalog.dto'

export class TicketTemplate extends AggregateRoot {
	constructor(
		private readonly id: TicketTemplateId,
		private categoryId: TicketCategoryId,
		private name: TicketTemplateName,
		private description: string | null,
		private type: TicketType,
		private defaultPriority: TicketPriority,
		private firstResponseMinutes: TicketSlaMinutes,
		private resolutionMinutes: TicketSlaMinutes,
		private routingMode: TicketRoutingMode,
		private defaultUnidadId: UnidadId | null,
		private allowFirstContactResolution: boolean,
		private allowSelfClaim: boolean,
		private allowSelfUnitCreation: boolean,
		private requiresApproval: boolean,
		private approverStrategy: TicketApproverStrategy,
		private approverUnidadId: UnidadId | null,
		private approverUserId: UserId | null,
		private visibilityScope: TicketVisibilityScope,
		private allowedCreatorUnidadIds: string[],
		private requiresDevice: boolean,
		private requiresLocation: boolean,
		private formSchema: TicketFormFieldSchema[],
		private defaultChecklist: string[],
		private suggestedManualIds: string[],
		private suggestedKnownErrorIds: string[],
		private isActive: boolean,
		private sortOrder: TicketSortOrder,
		private version: number,
		private readonly createdAt: Date,
		private updatedAt: Date
	) {
		super()
	}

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

	static create(params: CreateTicketTemplateParams): TicketTemplate {
		const id = TicketTemplateId.random()
		const categoryId = new TicketCategoryId(params.categoryId)
		const name = new TicketTemplateName(params.name)
		const type = new TicketType(params.type)
		const defaultPriority = new TicketPriority(params.defaultPriority)
		const firstResponseMinutes = new TicketSlaMinutes(params.firstResponseMinutes, 'firstResponseMinutes')
		const resolutionMinutes = new TicketSlaMinutes(params.resolutionMinutes, 'resolutionMinutes')
		const routingMode = new TicketRoutingMode(params.routingMode)
		const visibilityScope = new TicketVisibilityScope(params.visibilityScope ?? TicketVisibilityScopeEnum.ALL_USERS)
		const requiresApproval = Boolean(params.requiresApproval)
		const approverStrategy = new TicketApproverStrategy(params.approverStrategy ?? null)
		const defaultUnidadId = params.defaultUnidadId?.trim() ? new UnidadId(params.defaultUnidadId.trim()) : null
		const approverUnidadId = params.approverUnidadId?.trim() ? new UnidadId(params.approverUnidadId.trim()) : null
		const approverUserId = params.approverUserId?.trim() ? new UserId(params.approverUserId.trim()) : null
		const sortOrder = new TicketSortOrder(params.sortOrder ?? 0)

		TicketTemplate.validateBusinessRules({
			firstResponseMinutes: firstResponseMinutes.value,
			resolutionMinutes: resolutionMinutes.value,
			requiresApproval,
			approverStrategy: approverStrategy.value,
			approverUnidadId: approverUnidadId?.value ?? null,
			approverUserId: approverUserId?.value ?? null
		})

		const now = new Date()
		const template = new TicketTemplate(
			id,
			categoryId,
			name,
			params.description?.trim() || null,
			type,
			defaultPriority,
			firstResponseMinutes,
			resolutionMinutes,
			routingMode,
			defaultUnidadId,
			Boolean(params.allowFirstContactResolution),
			params.allowSelfClaim ?? true,
			Boolean(params.allowSelfUnitCreation),
			requiresApproval,
			approverStrategy,
			approverUnidadId,
			approverUserId,
			visibilityScope,
			Array.isArray(params.allowedCreatorUnidadIds)
				? [...new Set(params.allowedCreatorUnidadIds.filter(Boolean).map(u => new UnidadId(u).value))]
				: [],
			Boolean(params.requiresDevice),
			params.requiresLocation ?? true,
			Array.isArray(params.formSchema) ? params.formSchema : [],
			Array.isArray(params.defaultChecklist)
				? params.defaultChecklist.map(item => String(item).trim()).filter(Boolean)
				: [],
			Array.isArray(params.suggestedManualIds) ? [...new Set(params.suggestedManualIds.filter(Boolean))] : [],
			Array.isArray(params.suggestedKnownErrorIds)
				? [...new Set(params.suggestedKnownErrorIds.filter(Boolean))]
				: [],
			params.isActive ?? true,
			sortOrder,
			0,
			now,
			now
		)

		template.record(
			new TicketTemplateCreatedDomainEvent({
				aggregateId: id.value,
				categoryId: categoryId.value,
				name: name.value,
				type: type.value
			})
		)

		return template
	}

	static fromPrimitives(dto: TicketTemplateDto): TicketTemplate {
		return new TicketTemplate(
			new TicketTemplateId(dto.id),
			new TicketCategoryId(dto.categoryId),
			new TicketTemplateName(dto.name),
			dto.description ?? null,
			new TicketType(dto.type),
			new TicketPriority(dto.defaultPriority),
			new TicketSlaMinutes(dto.firstResponseMinutes, 'firstResponseMinutes'),
			new TicketSlaMinutes(dto.resolutionMinutes, 'resolutionMinutes'),
			new TicketRoutingMode(dto.routingMode),
			dto.defaultUnidadId ? new UnidadId(dto.defaultUnidadId) : null,
			Boolean(dto.allowFirstContactResolution),
			dto.allowSelfClaim ?? true,
			Boolean(dto.allowSelfUnitCreation),
			Boolean(dto.requiresApproval),
			new TicketApproverStrategy(dto.approverStrategy ?? null),
			dto.approverUnidadId ? new UnidadId(dto.approverUnidadId) : null,
			dto.approverUserId ? new UserId(dto.approverUserId) : null,
			new TicketVisibilityScope(dto.visibilityScope),
			Array.isArray(dto.allowedCreatorUnidadIds) ? [...dto.allowedCreatorUnidadIds] : [],
			Boolean(dto.requiresDevice),
			dto.requiresLocation ?? true,
			Array.isArray(dto.formSchema) ? [...dto.formSchema] : [],
			Array.isArray(dto.defaultChecklist) ? [...dto.defaultChecklist] : [],
			Array.isArray(dto.suggestedManualIds) ? [...dto.suggestedManualIds] : [],
			Array.isArray(dto.suggestedKnownErrorIds) ? [...dto.suggestedKnownErrorIds] : [],
			dto.isActive,
			new TicketSortOrder(dto.sortOrder ?? 0),
			dto.version ?? 0,
			dto.createdAt ? new Date(dto.createdAt) : new Date(),
			dto.updatedAt ? new Date(dto.updatedAt) : new Date()
		)
	}

	toPrimitives(): TicketTemplateDto {
		return {
			id: this.id.value,
			categoryId: this.categoryId.value,
			name: this.name.value,
			description: this.description,
			type: this.type.value,
			defaultPriority: this.defaultPriority.value,
			firstResponseMinutes: this.firstResponseMinutes.value,
			resolutionMinutes: this.resolutionMinutes.value,
			routingMode: this.routingMode.value,
			defaultUnidadId: this.defaultUnidadId?.value ?? null,
			allowFirstContactResolution: this.allowFirstContactResolution,
			allowSelfClaim: this.allowSelfClaim,
			allowSelfUnitCreation: this.allowSelfUnitCreation,
			requiresApproval: this.requiresApproval,
			approverStrategy: this.approverStrategy.value,
			approverUnidadId: this.approverUnidadId?.value ?? null,
			approverUserId: this.approverUserId?.value ?? null,
			visibilityScope: this.visibilityScope.value,
			allowedCreatorUnidadIds: [...this.allowedCreatorUnidadIds],
			requiresDevice: this.requiresDevice,
			requiresLocation: this.requiresLocation,
			formSchema: [...this.formSchema],
			defaultChecklist: [...this.defaultChecklist],
			suggestedManualIds: [...this.suggestedManualIds],
			suggestedKnownErrorIds: [...this.suggestedKnownErrorIds],
			isActive: this.isActive,
			sortOrder: this.sortOrder.value,
			version: this.version,
			createdAt: this.createdAt,
			updatedAt: this.updatedAt
		}
	}
}
