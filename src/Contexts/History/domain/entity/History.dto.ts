import { type DeviceDto } from '../../../Device/Device/domain/dto/Device.dto'
import { type DeviceId } from '../../../Device/Device/domain/valueObject/DeviceId'
import { type EmployeeDto } from '../../../employee/Employee/domain/entity/Employee.dto'
import { type EmployeeId } from '../../../employee/Employee/domain/valueObject/EmployeeId'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type UserDto } from '../../../User/user/domain/entity/User.dto'
import { type UserId } from '../../../User/user/domain/valueObject/UserId'
import { type CreatedAt } from '../valueObject/CreatedAt'
import { type ActionType } from '../valueObject/HistoryAction'
import { type HistoryEntityId } from '../valueObject/HistoryEntityId'
import { type HistoryEntityTypeValue } from '../valueObject/HistoryEntityType'
import { type HistoryId } from '../valueObject/HistoryId'

/**
 * @interface History
 * @description Represents the primitive structure of a polymorphic History / Audit record.
 */
export interface History {
	id: Primitives<HistoryId>
	entityType: HistoryEntityTypeValue
	entityId: Primitives<HistoryEntityId>
	deviceId: Primitives<DeviceId> | null
	userId: Primitives<UserId> | null
	employeeId: Primitives<EmployeeId> | null
	action: ActionType
	/** @description A snapshot of the data before the change occurred. */
	oldData: Record<string, unknown>
	/** @description A snapshot of the data after the change occurred. */
	newData: Record<string, unknown>
	createdAt: Primitives<CreatedAt>
}

export type HistoryPrimitives = History

/**
 * @description Parameters needed to create a new History record.
 */
export type HistoryParams = Omit<History, 'id' | 'entityType' | 'entityId' | 'deviceId' | 'userId'> & {
	entityType?: HistoryEntityTypeValue
	entityId?: Primitives<HistoryEntityId>
	deviceId?: Primitives<DeviceId> | null
	userId?: Primitives<UserId> | null
}

/**
 * @interface HistoryTargetEntity
 * @description Unified readable summary of the affected entity referenced by `entityType` and `entityId`.
 */
export interface HistoryTargetEntity {
	id: string
	entityType: HistoryEntityTypeValue
	label: string
	sublabel?: string | null
	exists: boolean
}

/**
 * @interface HistoryDto
 * @extends History
 * @description Data Transfer Object for a History record, including related entities.
 */
export type HistoryDto = History & {
	employee: EmployeeDto | null
	device: DeviceDto | null
	user: UserDto | null
	targetEntity?: HistoryTargetEntity
	/** @description An object detailing the specific fields that were changed. */
	cambios?: Record<string, { oldValue: unknown; newValue: unknown }>
}
