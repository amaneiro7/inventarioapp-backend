import type {
	TicketActivityTypeEnum,
	TicketApprovalStatusEnum,
	TicketPriorityEnum,
	TicketSlaStatusEnum,
	TicketStatusEnum,
	TicketTypeEnum
} from '../../domain/TicketEnums'

export interface TicketDto {
	id: string
	code: string
	parentTicketId: string | null
	templateId: string
	areaId: string
	categoryId: string
	type: TicketTypeEnum
	priority: TicketPriorityEnum
	status: TicketStatusEnum
	title: string
	description: string
	reporterUserId: string
	affectedEmployeeId: string
	assignedUnidadId: string | null
	assignedToUserId: string | null
	locationId: string | null
	locationDetail: string | null
	contactPhone: string | null
	deviceId: string | null
	softwareId: string | null
	knownErrorId: string | null
	customFields: Record<string, unknown>
	firstResponseDueAt: Date | null
	firstRespondedAt: Date | null
	resolutionDueAt: Date | null
	resolvedAt: Date | null
	closedAt: Date | null
	slaPausedAt: Date | null
	slaPausedMinutes: number
	slaStatus: TicketSlaStatusEnum
	resolutionSummary: string | null
	cancellationReason: string | null
	autoCloseAt: Date | null
	csatRating: number | null
	csatComment: string | null
	csatExpiresAt: Date | null
	resolvedByFirstContact: boolean
	version: number
	createdAt: Date
	updatedAt: Date
}

export interface TicketApprovalDto {
	id: string
	ticketId: string
	approverUserId: string | null
	approverUnidadId: string | null
	status: TicketApprovalStatusEnum
	comment: string | null
	decidedByUserId: string | null
	decidedAt: Date | null
	createdAt: Date
	updatedAt: Date
}

export interface TicketCommentDto {
	id: string
	ticketId: string
	authorUserId: string
	body: string
	isInternal: boolean
	createdAt: Date
	updatedAt: Date
}

export interface TicketAttachmentDto {
	id: string
	ticketId: string
	commentId: string | null
	uploadedByUserId: string
	originalName: string
	storedPath: string
	mimeType: string
	sizeBytes: number
	createdAt: Date
	updatedAt: Date
}

export interface TicketChecklistItemDto {
	id: string
	ticketId: string
	title: string
	isCompleted: boolean
	completedByUserId: string | null
	completedAt: Date | null
	position: number
	createdAt: Date
	updatedAt: Date
}

export interface TicketActivityDto {
	id: string
	ticketId: string
	actorUserId: string | null
	activityType: TicketActivityTypeEnum
	description: string
	metadata: Record<string, unknown>
	createdAt: Date
}

export interface TicketDetailDto extends TicketDto {
	approvals: TicketApprovalDto[]
	comments: TicketCommentDto[]
	attachments: TicketAttachmentDto[]
	checklist: TicketChecklistItemDto[]
	activities: TicketActivityDto[]
}

export interface TicketActorContext {
	userId: string
	employeeId: string
	roleId: string
	userType: string
	unidadId: string | null
	accessibleUnidadIds: string[]
	isAdmin: boolean
	canReadList: boolean
	canRead: boolean
	canCreateOnBehalf: boolean
	canClaim: boolean
	canAssign: boolean
	canUpdate: boolean
	canRedirect: boolean
	canResolve: boolean
	canClose: boolean
	canCancel: boolean
	canApprove: boolean
	canCommentInternal: boolean
	canManageCrossUnit: boolean
}

export type TicketListView = 'my' | 'queue' | 'assigned' | 'approvals' | 'all'

export interface TicketListFilters {
	view: TicketListView
	actorUserId: string
	actorUnidadId: string | null
	accessibleUnidadIds: string[]
	isAdmin: boolean
	canManageCrossUnit: boolean
	status?: TicketStatusEnum | string
	areaId?: string
	categoryId?: string
	priority?: TicketPriorityEnum | string
	slaStatus?: TicketSlaStatusEnum | string
	assignedUnidadId?: string
	assignedToUserId?: string
	search?: string
	page?: number
	pageSize?: number
}

export interface TicketListResult {
	data: TicketDto[]
	total: number
	page: number
	pageSize: number
}

export interface CreateTicketInput {
	templateId: string
	title: string
	description: string
	affectedEmployeeId?: string
	locationId?: string | null
	locationDetail?: string | null
	contactPhone?: string | null
	deviceId?: string | null
	softwareId?: string | null
	knownErrorId?: string | null
	customFields?: Record<string, unknown>
	priority?: TicketPriorityEnum | string
}

export interface UpdateTicketInput {
	title?: string
	description?: string
	priority?: TicketPriorityEnum | string
	locationId?: string | null
	locationDetail?: string | null
	contactPhone?: string | null
	deviceId?: string | null
	softwareId?: string | null
	knownErrorId?: string | null
	customFields?: Record<string, unknown>
	version?: number
}

export interface RedirectTicketInput {
	templateId: string
	reason: string
	assignedUnidadId?: string | null
	version?: number
}

export interface CancelAndCloneTicketInput {
	templateId: string
	reason: string
	title?: string
	description?: string
	locationId?: string | null
	version?: number
}

export interface CreateTicketActivityInput {
	actorUserId: string | null
	activityType: TicketActivityTypeEnum
	description: string
	metadata?: Record<string, unknown>
}
