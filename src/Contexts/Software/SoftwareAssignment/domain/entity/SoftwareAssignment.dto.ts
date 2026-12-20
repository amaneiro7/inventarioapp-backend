import { type DeviceDto } from '../../../../Device/Device/domain/dto/Device.dto'
import { type EmployeeDto } from '../../../../employee/Employee/domain/entity/Employee.dto'
import { type UserDto } from '../../../../User/user/domain/entity/User.dto'
import { type SoftwareDto } from '../../../Software/domain/entity/Software.dto'
import { type SoftwareLicenseDto } from '../../../SoftwareLicense/domain/entity/SoftwareLicense.dto'

export enum SoftwareAssignmentStatusEnum {
	ACTIVE = 'ACTIVE',
	UNINSTALLED = 'UNINSTALLED',
	REVOKED = 'REVOKED'
}

export interface SoftwareAssignment {
	id: string
	softwareId: string
	softwareLicenseId: string | null
	deviceId: string | null
	employeeId: string | null
	assignedByUserId: string
	installedVersion: string | null
	status: SoftwareAssignmentStatusEnum
	assignedAt: Date
	unassignedAt: Date | null
	notes: string | null
	version: number
}

export type SoftwareAssignmentPrimitives = SoftwareAssignment

export type SoftwareAssignmentParams = Omit<SoftwareAssignment, 'id' | 'version' | 'assignedAt' | 'unassignedAt'> & {
	assignedAt?: Date
	unassignedAt?: Date | null
}

export type SoftwareAssignmentDto = SoftwareAssignment & {
	software?: SoftwareDto
	license?: SoftwareLicenseDto | null
	device?: DeviceDto | null
	employee?: EmployeeDto | null
	assignedByUser?: UserDto
	createdAt?: Date
	updatedAt?: Date
}
