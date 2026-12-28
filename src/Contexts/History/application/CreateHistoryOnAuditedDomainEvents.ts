import { AccessPolicyCreatedDomainEvent } from '../../AccessControl/AccessPolicy/domain/event/AccessPolicyCreatedDomainEvent'
import { AccessPolicyRemovedDomainEvent } from '../../AccessControl/AccessPolicy/domain/event/AccessPolicyRemovedDomainEvent'
import { AccessPolicyUpdatedDomainEvent } from '../../AccessControl/AccessPolicy/domain/event/AccessPolicyUpdatedDomainEvent'
import { PermissionGroupCreatedDomainEvent } from '../../AccessControl/PermissionGroup/domain/event/PermissionGroupCreatedDomainEvent'
import { PermissionGroupRemovedDomainEvent } from '../../AccessControl/PermissionGroup/domain/event/PermissionGroupRemovedDomainEvent'
import { PermissionGroupUpdatedDomainEvent } from '../../AccessControl/PermissionGroup/domain/event/PermissionGroupUpdatedDomainEvent'
import { EmployeeCreatedDomainEvent } from '../../employee/Employee/domain/event/EmployeeCreatedDomainEvent'
import { EmployeeReactivatedDomainEvent } from '../../employee/Employee/domain/event/EmployeeReactivatedDomainEvent'
import { EmployeeRemovedDomainEvent } from '../../employee/Employee/domain/event/EmployeeRemovedDomainEvent'
import { EmployeeTerminatedDomainEvent } from '../../employee/Employee/domain/event/EmployeeTerminatedDomainEvent'
import { EmployeeUpdatedDomainEvent } from '../../employee/Employee/domain/event/EmployeeUpdatedDomainEvent'
import { KnownErrorCreatedDomainEvent } from '../../KnowledgeBase/KnownError/domain/event/KnownErrorCreatedDomainEvent'
import { KnownErrorRemovedDomainEvent } from '../../KnowledgeBase/KnownError/domain/event/KnownErrorRemovedDomainEvent'
import { KnownErrorUpdatedDomainEvent } from '../../KnowledgeBase/KnownError/domain/event/KnownErrorUpdatedDomainEvent'
import { KnownErrorVerifiedDomainEvent } from '../../KnowledgeBase/KnownError/domain/event/KnownErrorVerifiedDomainEvent'
import { ManualCreatedDomainEvent } from '../../KnowledgeBase/Manual/domain/event/ManualCreatedDomainEvent'
import { ManualPublishedDomainEvent } from '../../KnowledgeBase/Manual/domain/event/ManualPublishedDomainEvent'
import { ManualRemovedDomainEvent } from '../../KnowledgeBase/Manual/domain/event/ManualRemovedDomainEvent'
import { ManualUpdatedDomainEvent } from '../../KnowledgeBase/Manual/domain/event/ManualUpdatedDomainEvent'
import { ShipmentCancelledDomainEvent } from '../../Shipment/Shipment/domain/event/ShipmentCancelledDomainEvent'
import { ShipmentCreatedDomainEvent } from '../../Shipment/Shipment/domain/event/ShipmentCreatedDomainEvent'
import { ShipmentDeliveredDomainEvent } from '../../Shipment/Shipment/domain/event/ShipmentDeliveredDomainEvent'
import { ShipmentStatusChangedDomainEvent } from '../../Shipment/Shipment/domain/event/ShipmentStatusChangedDomainEvent'
import { SoftwareCreatedDomainEvent } from '../../Software/Software/domain/event/SoftwareCreatedDomainEvent'
import { SoftwareRemovedDomainEvent } from '../../Software/Software/domain/event/SoftwareRemovedDomainEvent'
import { SoftwareUpdatedDomainEvent } from '../../Software/Software/domain/event/SoftwareUpdatedDomainEvent'
import {
	SoftwareAssignedDomainEvent,
	SoftwareUnassignedDomainEvent
} from '../../Software/SoftwareAssignment/domain/event/SoftwareAssignmentEvents'
import {
	SoftwareLicenseCreatedDomainEvent,
	SoftwareLicenseRemovedDomainEvent,
	SoftwareLicenseUpdatedDomainEvent
} from '../../Software/SoftwareLicense/domain/event/SoftwareLicenseEvents'
import { UserAccountLockedDomainEvent } from '../../User/user/domain/event/UserAccountLockedDomainEvent'
import { UserAccountReactivatedDomainEvent } from '../../User/user/domain/event/UserAccountReactivatedDomainEvent'
import { UserAccountSuspendedDomainEvent } from '../../User/user/domain/event/UserAccountSuspendedDomainEvent'
import { UserAccountUnlockedDomainEvent } from '../../User/user/domain/event/UserAccountUnlockedDomainEvent'
import { UserCreatedDomainEvent } from '../../User/user/domain/event/UserCreatedDomainEvent'
import { UserPasswordChangedDomainEvent } from '../../User/user/domain/event/UserPasswordChangedDomainEvent'
import { UserRoleUpdatedDomainEvent } from '../../User/user/domain/event/UserRoleUpdatedDomainEvent'
import {
	OperatingSystemCreatedDomainEvent,
	OperatingSystemRemovedDomainEvent,
	OperatingSystemUpdatedDomainEvent
} from '../../Features/OperatingSystem/OperatingSystem/domain/event/OperatingSystemDomainEvents'
import {
	SoftwareProfileCreatedDomainEvent,
	SoftwareProfileRemovedDomainEvent,
	SoftwareProfileUpdatedDomainEvent
} from '../../Software/SoftwareProfile/domain/event/SoftwareProfileEvents'
import {
	TodoClaimedDomainEvent,
	TodoCreatedDomainEvent,
	TodoDeletedDomainEvent,
	TodoUpdatedDomainEvent
} from '../../Todo/domain/event/TodoEvents'
import { historyEntityTypes } from '../domain/valueObject/HistoryEntityType'
import type { HistoryEntityTypeValue } from '../domain/valueObject/HistoryEntityType'
import type { DomainEvent, DomainEventClass } from '../../Shared/domain/event/DomainEvent'
import type { DomainEventSubscriber } from '../../Shared/domain/event/DomainEventSubscriber'
import type { ActionType } from '../domain/valueObject/HistoryAction'
import type { HistoryCreator } from './HistoryCreator'

interface FieldChange {
	field: string
	oldValue: unknown
	newValue: unknown
}

interface AuditMapping {
	entityType: HistoryEntityTypeValue
	action: ActionType
	deviceId?: string | null
	employeeId?: string | null
	userIdFallback?: string | null
	oldData: Record<string, unknown>
	newData: Record<string, unknown>
}

type EventMapper = (event: DomainEvent) => AuditMapping | null

function changesToSnapshots(changes: FieldChange[] = []): {
	oldData: Record<string, unknown>
	newData: Record<string, unknown>
} {
	const oldData: Record<string, unknown> = {}
	const newData: Record<string, unknown> = {}

	for (const change of changes) {
		oldData[change.field] = change.oldValue
		newData[change.field] = change.newValue
	}

	return { oldData, newData }
}

const simpleCreate =
	(entityType: HistoryEntityTypeValue, extra?: (event: DomainEvent) => Partial<AuditMapping>): EventMapper =>
	event => ({
		entityType,
		action: 'CREATE',
		oldData: {},
		newData: (event.toPrimitives() as Record<string, unknown>) ?? {},
		...extra?.(event)
	})

const simpleRemove =
	(entityType: HistoryEntityTypeValue, extra?: (event: DomainEvent) => Partial<AuditMapping>): EventMapper =>
	event => ({
		entityType,
		action: 'DELETE',
		oldData: (event.toPrimitives() as Record<string, unknown>) ?? {},
		newData: {},
		...extra?.(event)
	})

const changesUpdate =
	(entityType: HistoryEntityTypeValue, extra?: (event: DomainEvent) => Partial<AuditMapping>): EventMapper =>
	event => {
		const { changes } = event as DomainEvent & { changes?: FieldChange[] }
		const { oldData, newData } = changesToSnapshots(changes)
		return {
			entityType,
			action: 'UPDATE',
			oldData,
			newData,
			...extra?.(event)
		}
	}

const AUDIT_EVENT_REGISTRY: Array<{ eventClass: DomainEventClass; map: EventMapper }> = [
	// Software
	{ eventClass: SoftwareCreatedDomainEvent, map: simpleCreate(historyEntityTypes.SOFTWARE) },
	{ eventClass: SoftwareUpdatedDomainEvent, map: changesUpdate(historyEntityTypes.SOFTWARE) },
	{ eventClass: SoftwareRemovedDomainEvent, map: simpleRemove(historyEntityTypes.SOFTWARE) },
	// Software License
	{ eventClass: SoftwareLicenseCreatedDomainEvent, map: simpleCreate(historyEntityTypes.SOFTWARE_LICENSE) },
	{
		eventClass: SoftwareLicenseUpdatedDomainEvent,
		map: event => {
			const evt = event as SoftwareLicenseUpdatedDomainEvent
			if (evt.changes && evt.changes.length > 0) {
				const { oldData, newData } = changesToSnapshots(evt.changes)
				return {
					entityType: historyEntityTypes.SOFTWARE_LICENSE,
					action: 'UPDATE',
					oldData,
					newData
				}
			}
			return {
				entityType: historyEntityTypes.SOFTWARE_LICENSE,
				action: 'UPDATE',
				oldData: {},
				newData: (event.toPrimitives() as Record<string, unknown>) ?? {}
			}
		}
	},
	{ eventClass: SoftwareLicenseRemovedDomainEvent, map: simpleRemove(historyEntityTypes.SOFTWARE_LICENSE) },
	// Operating System
	{ eventClass: OperatingSystemCreatedDomainEvent, map: simpleCreate(historyEntityTypes.OPERATING_SYSTEM) },
	{ eventClass: OperatingSystemUpdatedDomainEvent, map: changesUpdate(historyEntityTypes.OPERATING_SYSTEM) },
	{ eventClass: OperatingSystemRemovedDomainEvent, map: simpleRemove(historyEntityTypes.OPERATING_SYSTEM) },
	// Software Assignment
	{
		eventClass: SoftwareAssignedDomainEvent,
		map: event => {
			const evt = event as SoftwareAssignedDomainEvent
			return {
				entityType: historyEntityTypes.SOFTWARE_ASSIGNMENT,
				action: 'ASSIGN',
				deviceId: evt.deviceId,
				employeeId: evt.employeeId,
				oldData: {},
				newData: evt.toPrimitives() as unknown as Record<string, unknown>
			}
		}
	},
	{
		eventClass: SoftwareUnassignedDomainEvent,
		map: event => {
			const evt = event as SoftwareUnassignedDomainEvent
			return {
				entityType: historyEntityTypes.SOFTWARE_ASSIGNMENT,
				action: 'UNASSIGN',
				deviceId: evt.deviceId,
				employeeId: evt.employeeId,
				oldData: evt.toPrimitives() as unknown as Record<string, unknown>,
				newData: {}
			}
		}
	},
	// Manual
	{
		eventClass: ManualCreatedDomainEvent,
		map: simpleCreate(historyEntityTypes.MANUAL, event => ({
			userIdFallback: (event as ManualCreatedDomainEvent).authorUserId
		}))
	},
	{ eventClass: ManualUpdatedDomainEvent, map: changesUpdate(historyEntityTypes.MANUAL) },
	{
		eventClass: ManualPublishedDomainEvent,
		map: event => {
			const evt = event as ManualPublishedDomainEvent
			return {
				entityType: historyEntityTypes.MANUAL,
				action: 'UPDATE',
				userIdFallback: evt.updatedByUserId,
				oldData: { status: 'DRAFT' },
				newData: { ...(evt.toPrimitives() as Record<string, unknown>), status: 'PUBLISHED' }
			}
		}
	},
	{ eventClass: ManualRemovedDomainEvent, map: simpleRemove(historyEntityTypes.MANUAL) },
	// Known Error
	{
		eventClass: KnownErrorCreatedDomainEvent,
		map: simpleCreate(historyEntityTypes.KNOWN_ERROR, event => ({
			userIdFallback: (event as KnownErrorCreatedDomainEvent).reportedByUserId
		}))
	},
	{ eventClass: KnownErrorUpdatedDomainEvent, map: changesUpdate(historyEntityTypes.KNOWN_ERROR) },
	{
		eventClass: KnownErrorVerifiedDomainEvent,
		map: event => {
			const evt = event as KnownErrorVerifiedDomainEvent
			return {
				entityType: historyEntityTypes.KNOWN_ERROR,
				action: 'UPDATE',
				userIdFallback: evt.verifiedByUserId,
				oldData: { verifiedByUserId: null },
				newData: evt.toPrimitives() as unknown as Record<string, unknown>
			}
		}
	},
	{ eventClass: KnownErrorRemovedDomainEvent, map: simpleRemove(historyEntityTypes.KNOWN_ERROR) },
	// Employee
	{
		eventClass: EmployeeCreatedDomainEvent,
		map: simpleCreate(historyEntityTypes.EMPLOYEE, event => ({ employeeId: event.aggregateId }))
	},
	{
		eventClass: EmployeeUpdatedDomainEvent,
		map: changesUpdate(historyEntityTypes.EMPLOYEE, event => ({ employeeId: event.aggregateId }))
	},
	{
		eventClass: EmployeeTerminatedDomainEvent,
		map: event => ({
			entityType: historyEntityTypes.EMPLOYEE,
			action: 'UPDATE',
			employeeId: event.aggregateId,
			oldData: { isStillWorking: true },
			newData: (event.toPrimitives() as Record<string, unknown>) ?? {}
		})
	},
	{
		eventClass: EmployeeReactivatedDomainEvent,
		map: event => ({
			entityType: historyEntityTypes.EMPLOYEE,
			action: 'UPDATE',
			employeeId: event.aggregateId,
			oldData: { isStillWorking: false },
			newData: (event.toPrimitives() as Record<string, unknown>) ?? {}
		})
	},
	{
		eventClass: EmployeeRemovedDomainEvent,
		map: simpleRemove(historyEntityTypes.EMPLOYEE, event => ({ employeeId: event.aggregateId }))
	},
	// User & Security
	{
		eventClass: UserCreatedDomainEvent,
		map: simpleCreate(historyEntityTypes.USER, event => ({
			employeeId: (event as UserCreatedDomainEvent).employeeId
		}))
	},
	{
		eventClass: UserRoleUpdatedDomainEvent,
		map: event => ({
			entityType: historyEntityTypes.USER,
			action: 'UPDATE',
			oldData: {},
			newData: (event.toPrimitives() as Record<string, unknown>) ?? {}
		})
	},
	{
		eventClass: UserAccountLockedDomainEvent,
		map: event => ({
			entityType: historyEntityTypes.USER,
			action: 'UPDATE',
			oldData: { accountLocked: false },
			newData: { ...(event.toPrimitives() as Record<string, unknown>), accountLocked: true }
		})
	},
	{
		eventClass: UserAccountUnlockedDomainEvent,
		map: () => ({
			entityType: historyEntityTypes.USER,
			action: 'UPDATE',
			oldData: { accountLocked: true },
			newData: { accountLocked: false }
		})
	},
	{
		eventClass: UserAccountSuspendedDomainEvent,
		map: () => ({
			entityType: historyEntityTypes.USER,
			action: 'UPDATE',
			oldData: {},
			newData: { status: 'SUSPENDED' }
		})
	},
	{
		eventClass: UserAccountReactivatedDomainEvent,
		map: () => ({
			entityType: historyEntityTypes.USER,
			action: 'UPDATE',
			oldData: {},
			newData: { status: 'ACTIVE', reactivated: true }
		})
	},
	{
		eventClass: UserPasswordChangedDomainEvent,
		map: () => ({
			entityType: historyEntityTypes.USER,
			action: 'UPDATE',
			oldData: {},
			newData: { passwordChanged: true }
		})
	},
	// Access Control
	{ eventClass: AccessPolicyCreatedDomainEvent, map: simpleCreate(historyEntityTypes.ACCESS_POLICY) },
	{ eventClass: AccessPolicyUpdatedDomainEvent, map: changesUpdate(historyEntityTypes.ACCESS_POLICY) },
	{ eventClass: AccessPolicyRemovedDomainEvent, map: simpleRemove(historyEntityTypes.ACCESS_POLICY) },
	{ eventClass: PermissionGroupCreatedDomainEvent, map: simpleCreate(historyEntityTypes.PERMISSION_GROUP) },
	{ eventClass: PermissionGroupUpdatedDomainEvent, map: changesUpdate(historyEntityTypes.PERMISSION_GROUP) },
	{ eventClass: PermissionGroupRemovedDomainEvent, map: simpleRemove(historyEntityTypes.PERMISSION_GROUP) },
	// Shipment
	{
		eventClass: ShipmentCreatedDomainEvent,
		map: simpleCreate(historyEntityTypes.SHIPMENT, event => ({
			userIdFallback: (event as ShipmentCreatedDomainEvent).sentBy
		}))
	},
	{
		eventClass: ShipmentStatusChangedDomainEvent,
		map: event => {
			const evt = event as ShipmentStatusChangedDomainEvent
			return {
				entityType: historyEntityTypes.SHIPMENT,
				action: 'UPDATE',
				oldData: { status: evt.oldStatus },
				newData: { status: evt.newStatus }
			}
		}
	},
	{
		eventClass: ShipmentDeliveredDomainEvent,
		map: event => ({
			entityType: historyEntityTypes.SHIPMENT,
			action: 'UPDATE',
			oldData: {},
			newData: { ...(event.toPrimitives() as Record<string, unknown>), status: 'DELIVERED' }
		})
	},
	{
		eventClass: ShipmentCancelledDomainEvent,
		map: event => ({
			entityType: historyEntityTypes.SHIPMENT,
			action: 'UPDATE',
			oldData: {},
			newData: { ...(event.toPrimitives() as Record<string, unknown>), status: 'CANCELLED' }
		})
	},
	// Software Profile
	{ eventClass: SoftwareProfileCreatedDomainEvent, map: simpleCreate(historyEntityTypes.SOFTWARE_PROFILE) },
	{ eventClass: SoftwareProfileUpdatedDomainEvent, map: changesUpdate(historyEntityTypes.SOFTWARE_PROFILE) },
	{ eventClass: SoftwareProfileRemovedDomainEvent, map: simpleRemove(historyEntityTypes.SOFTWARE_PROFILE) },
	// Todo (solo tareas no privadas)
	{
		eventClass: TodoCreatedDomainEvent,
		map: event => {
			const evt = event as TodoCreatedDomainEvent
			if (evt.isPrivate) return null
			return {
				entityType: historyEntityTypes.TODO,
				action: 'CREATE',
				deviceId: evt.deviceId,
				userIdFallback: evt.createdBy,
				oldData: {},
				newData: evt.toPrimitives() as unknown as Record<string, unknown>
			}
		}
	},
	{
		eventClass: TodoUpdatedDomainEvent,
		map: event => {
			const evt = event as TodoUpdatedDomainEvent
			if (evt.isPrivate) return null
			const { oldData, newData } = changesToSnapshots(evt.changes)
			return {
				entityType: historyEntityTypes.TODO,
				action: 'UPDATE',
				userIdFallback: evt.updatedById,
				oldData,
				newData
			}
		}
	},
	{
		eventClass: TodoClaimedDomainEvent,
		map: event => {
			const evt = event as TodoClaimedDomainEvent
			return {
				entityType: historyEntityTypes.TODO,
				action: 'ASSIGN',
				userIdFallback: evt.claimedBy,
				oldData: { assignedTo: null },
				newData: evt.toPrimitives() as unknown as Record<string, unknown>
			}
		}
	},
	{
		eventClass: TodoDeletedDomainEvent,
		map: event => {
			const evt = event as TodoDeletedDomainEvent
			if (evt.isPrivate) return null
			return {
				entityType: historyEntityTypes.TODO,
				action: 'DELETE',
				userIdFallback: evt.createdBy,
				oldData: evt.toPrimitives() as unknown as Record<string, unknown>,
				newData: {}
			}
		}
	}
]

const AUDIT_EVENT_HANDLERS = new Map<string, EventMapper>(
	AUDIT_EVENT_REGISTRY.map(entry => [entry.eventClass.EVENT_NAME, entry.map])
)

/**
 * @class CreateHistoryOnAuditedDomainEvents
 * @description Records polymorphic audit trail entries in `histories` for core domains beyond Device.
 */
export class CreateHistoryOnAuditedDomainEvents implements DomainEventSubscriber<DomainEvent> {
	private readonly historyCreator: HistoryCreator

	constructor({ historyCreator }: { historyCreator: HistoryCreator }) {
		this.historyCreator = historyCreator
	}

	async on(event: DomainEvent): Promise<void> {
		const handler = AUDIT_EVENT_HANDLERS.get(event.eventName)
		if (!handler) {
			return
		}

		const mapped = handler(event)
		if (!mapped) {
			return
		}
		await this.historyCreator.run({
			entityType: mapped.entityType,
			entityId: event.aggregateId,
			deviceId: mapped.deviceId ?? null,
			userId: event.userId ?? mapped.userIdFallback ?? null,
			employeeId: mapped.employeeId ?? null,
			action: mapped.action,
			oldData: mapped.oldData,
			newData: mapped.newData,
			createdAt: event.occurredOn ?? new Date()
		})
	}

	subscribedTo(): DomainEventClass[] {
		return AUDIT_EVENT_REGISTRY.map(entry => entry.eventClass)
	}
}
