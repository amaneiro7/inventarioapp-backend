import { type Transaction } from 'sequelize'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'
import { type SoftwareApprovalStatusEnum, type SoftwareTypeEnum } from '../../../Software/domain/entity/Software.dto'
import { type SoftwareAssignmentDto, type SoftwareAssignmentPrimitives } from '../entity/SoftwareAssignment.dto'

export interface PendingSoftwareDevicesQuery {
	softwareId?: string | null
	softwareType: SoftwareTypeEnum
	categoryIds: string[]
	statusIds: string[]
	locationId?: string | null
	search?: string | null
	page: number
	pageSize: number
}

export interface PendingSoftwareTargetOption {
	id: string
	name: string
	publisher: string
	softwareType: SoftwareTypeEnum
	approvalStatus: SoftwareApprovalStatusEnum
}

export interface PendingSoftwareDeviceItem {
	id: string
	serial: string | null
	activo: string | null
	statusId: string
	statusName: string | null
	categoryId: string
	categoryName: string | null
	brandName: string | null
	modelName: string | null
	computerName: string | null
	ipAddress: string | null
	locationId: string | null
	locationName: string | null
	siteName: string | null
	employeeId: string | null
	employeeName: string | null
	employeeUserName: string | null
	createdAt: Date | null
	updatedAt: Date | null
}

export interface PendingSoftwareDevicesResult {
	data: PendingSoftwareDeviceItem[]
	total: number
	page: number
	pageSize: number
	totalPages: number
	availableTargetSoftware: PendingSoftwareTargetOption[]
}

export abstract class SoftwareAssignmentRepository {
	abstract searchAll(criteria: Criteria): Promise<ResponseDB<SoftwareAssignmentDto>>
	abstract findById(id: string): Promise<SoftwareAssignmentDto | null>
	abstract findActiveDuplicate(params: {
		softwareId: string
		deviceId: string | null
		employeeId: string | null
		transaction?: Transaction
	}): Promise<SoftwareAssignmentDto | null>
	abstract hasActiveSoftwareForDevice(params: {
		deviceId: string
		softwareId?: string | null
		softwareType?: SoftwareTypeEnum
	}): Promise<boolean>
	abstract findDevicesMissingSoftware(params: PendingSoftwareDevicesQuery): Promise<PendingSoftwareDevicesResult>
	abstract save(payload: SoftwareAssignmentPrimitives, transaction?: Transaction): Promise<void>
}
