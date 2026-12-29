import type {
	CreateTicketActivityInput,
	TicketActivityDto,
	TicketApprovalDto,
	TicketAttachmentDto,
	TicketChecklistItemDto,
	TicketCommentDto,
	TicketDashboardFilters,
	TicketDashboardMetricsDto,
	TicketDetailDto,
	TicketDto,
	TicketListFilters,
	TicketListResult,
	TicketLookupDeviceDto,
	TicketLookupEmployeeDto,
	TicketLookupLocationDto
} from '../entity/Ticket.dto'

export interface CreateTicketWithRecordsParams {
	ticket: TicketDto
	approval?: Omit<TicketApprovalDto, 'id' | 'ticketId' | 'createdAt' | 'updatedAt'> | null
	checklistTitles: string[]
	activity: CreateTicketActivityInput
}

export abstract class TicketRepository {
	abstract nextCode(year: number): Promise<string>
	abstract createWithInitialRecords(params: CreateTicketWithRecordsParams): Promise<TicketDetailDto>
	abstract save(
		ticket: TicketDto,
		expectedVersion: number,
		activity?: CreateTicketActivityInput,
		approvalUpdate?: {
			approvalId: string
			status: TicketApprovalDto['status']
			comment: string | null
			decidedByUserId: string
			decidedAt: Date
		}
	): Promise<TicketDto>
	abstract findById(id: string): Promise<TicketDto | null>
	abstract findDetailById(
		id: string,
		options?: { includeInternalComments?: boolean }
	): Promise<TicketDetailDto | null>
	abstract list(filters: TicketListFilters): Promise<TicketListResult>
	abstract addComment(
		comment: Omit<TicketCommentDto, 'id' | 'createdAt' | 'updatedAt'>,
		activity?: CreateTicketActivityInput
	): Promise<TicketCommentDto>
	abstract addAttachment(
		attachment: Omit<TicketAttachmentDto, 'id' | 'createdAt' | 'updatedAt'>,
		activity?: CreateTicketActivityInput
	): Promise<TicketAttachmentDto>
	abstract findAttachmentById(ticketId: string, attachmentId: string): Promise<TicketAttachmentDto | null>
	abstract updateChecklistItem(params: {
		ticketId: string
		itemId: string
		isCompleted: boolean
		completedByUserId: string | null
		completedAt: Date | null
	}): Promise<TicketChecklistItemDto | null>
	abstract recordActivity(ticketId: string, activity: CreateTicketActivityInput): Promise<TicketActivityDto>
	abstract findActiveForSlaEvaluation(limit?: number): Promise<TicketDto[]>
	abstract findResolvedReadyForAutoClose(now: Date, limit?: number): Promise<TicketDto[]>
	abstract getDashboardMetrics(filters: TicketDashboardFilters): Promise<TicketDashboardMetricsDto>
	abstract findEmployeeLookupById(employeeId: string): Promise<TicketLookupEmployeeDto | null>
	abstract lookupEmployees(options: { search?: string; limit?: number }): Promise<TicketLookupEmployeeDto[]>
	abstract lookupDevices(options: {
		employeeId?: string | null
		locationId?: string | null
		search?: string
		exactMatchOnly?: boolean
		excludeEmployeeId?: string | null
		limit?: number
	}): Promise<TicketLookupDeviceDto[]>
	abstract lookupLocations(options: { search?: string; limit?: number }): Promise<TicketLookupLocationDto[]>
}
