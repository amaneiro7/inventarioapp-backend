import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { InvalidArgumentError } from '../../../../Shared/domain/errors/ApiError'
import { DeviceId } from '../../../../Device/Device/domain/valueObject/DeviceId'
import { EmployeeId } from '../../../../employee/Employee/domain/valueObject/EmployeeId'
import { UserId } from '../../../../User/user/domain/valueObject/UserId'
import { SoftwareId } from '../../../Software/domain/valueObject/SoftwareId'
import { SoftwareLicenseId } from '../../../SoftwareLicense/domain/valueObject/SoftwareLicenseId'
import { SoftwareAssignmentId } from '../valueObject/SoftwareAssignmentId'
import { SoftwareInstalledVersion } from '../valueObject/SoftwareInstalledVersion'
import { SoftwareAssignmentStatus } from '../valueObject/SoftwareAssignmentStatus'
import { SoftwareAssignmentNotes } from '../valueObject/SoftwareAssignmentNotes'
import { SoftwareAssignmentVersion } from '../valueObject/SoftwareAssignmentVersion'
import { SoftwareAssignedDomainEvent, SoftwareUnassignedDomainEvent } from '../event/SoftwareAssignmentEvents'
import {
	type SoftwareAssignmentDto,
	type SoftwareAssignmentParams,
	type SoftwareAssignmentPrimitives,
	SoftwareAssignmentStatusEnum
} from './SoftwareAssignment.dto'

/**
 * @class SoftwareAssignment
 * @description Aggregate Root representing a software installation or license assignment to a Device and/or Employee.
 */
export class SoftwareAssignment extends AggregateRoot {
	constructor(
		private readonly id: SoftwareAssignmentId,
		private readonly softwareId: SoftwareId,
		private softwareLicenseId: SoftwareLicenseId | null,
		private readonly deviceId: DeviceId | null,
		private readonly employeeId: EmployeeId | null,
		private readonly assignedByUserId: UserId,
		private installedVersion: SoftwareInstalledVersion,
		private status: SoftwareAssignmentStatus,
		private readonly assignedAt: Date,
		private unassignedAt: Date | null,
		private notes: SoftwareAssignmentNotes,
		private readonly version: SoftwareAssignmentVersion
	) {
		super()
		SoftwareAssignment.ensureTargetExists(deviceId?.value ?? null, employeeId?.value ?? null)
	}

	private static ensureTargetExists(deviceId: string | null, employeeId: string | null): void {
		if (!deviceId && !employeeId) {
			throw new InvalidArgumentError(
				'La asignación de software debe estar vinculada a al menos un equipo (deviceId) o empleado (employeeId).'
			)
		}
	}

	static create(params: SoftwareAssignmentParams): SoftwareAssignment {
		const id = SoftwareAssignmentId.random()
		const softwareId = new SoftwareId(params.softwareId)
		const licenseId = params.softwareLicenseId ? new SoftwareLicenseId(params.softwareLicenseId) : null
		const deviceId = params.deviceId ? new DeviceId(params.deviceId) : null
		const employeeId = params.employeeId ? new EmployeeId(params.employeeId) : null
		const assignedByUserId = new UserId(params.assignedByUserId)

		const entity = new SoftwareAssignment(
			id,
			softwareId,
			licenseId,
			deviceId,
			employeeId,
			assignedByUserId,
			new SoftwareInstalledVersion(params.installedVersion ?? null),
			new SoftwareAssignmentStatus(params.status ?? SoftwareAssignmentStatusEnum.ACTIVE),
			params.assignedAt ?? new Date(),
			params.unassignedAt ?? null,
			new SoftwareAssignmentNotes(params.notes ?? null),
			new SoftwareAssignmentVersion(0)
		)

		entity.record(
			new SoftwareAssignedDomainEvent({
				aggregateId: id.value,
				softwareId: softwareId.value,
				deviceId: deviceId?.value ?? null,
				employeeId: employeeId?.value ?? null
			})
		)

		return entity
	}

	static fromPrimitives(primitives: SoftwareAssignmentDto): SoftwareAssignment {
		return new SoftwareAssignment(
			new SoftwareAssignmentId(primitives.id),
			new SoftwareId(primitives.softwareId),
			primitives.softwareLicenseId ? new SoftwareLicenseId(primitives.softwareLicenseId) : null,
			primitives.deviceId ? new DeviceId(primitives.deviceId) : null,
			primitives.employeeId ? new EmployeeId(primitives.employeeId) : null,
			new UserId(primitives.assignedByUserId),
			new SoftwareInstalledVersion(primitives.installedVersion ?? null),
			new SoftwareAssignmentStatus(primitives.status),
			new Date(primitives.assignedAt),
			primitives.unassignedAt ? new Date(primitives.unassignedAt) : null,
			new SoftwareAssignmentNotes(primitives.notes ?? null),
			new SoftwareAssignmentVersion(primitives.version ?? 0)
		)
	}

	toPrimitives(): SoftwareAssignmentPrimitives {
		return {
			id: this.idValue,
			softwareId: this.softwareIdValue,
			softwareLicenseId: this.softwareLicenseIdValue,
			deviceId: this.deviceIdValue,
			employeeId: this.employeeIdValue,
			assignedByUserId: this.assignedByUserIdValue,
			installedVersion: this.installedVersionValue,
			status: this.statusValue,
			assignedAt: this.assignedAtValue,
			unassignedAt: this.unassignedAtValue,
			notes: this.notesValue,
			version: this.versionValue
		}
	}

	unassign(
		targetStatus:
			| SoftwareAssignmentStatusEnum.UNINSTALLED
			| SoftwareAssignmentStatusEnum.REVOKED = SoftwareAssignmentStatusEnum.UNINSTALLED,
		notes?: string | null
	): void {
		if (this.statusValue !== SoftwareAssignmentStatusEnum.ACTIVE) {
			throw new InvalidArgumentError(
				`La asignación ya se encuentra inactiva (estado actual: ${this.statusValue}).`
			)
		}
		this.status = new SoftwareAssignmentStatus(targetStatus)
		this.unassignedAt = new Date()
		if (notes !== undefined) {
			this.notes = new SoftwareAssignmentNotes(notes)
		}

		this.record(
			new SoftwareUnassignedDomainEvent({
				aggregateId: this.idValue,
				softwareId: this.softwareIdValue,
				deviceId: this.deviceIdValue,
				employeeId: this.employeeIdValue
			})
		)
	}

	get idValue(): string {
		return this.id.value
	}

	get softwareIdValue(): string {
		return this.softwareId.value
	}

	get softwareLicenseIdValue(): string | null {
		return this.softwareLicenseId?.value ?? null
	}

	get deviceIdValue(): string | null {
		return this.deviceId?.value ?? null
	}

	get employeeIdValue(): string | null {
		return this.employeeId?.value ?? null
	}

	get assignedByUserIdValue(): string {
		return this.assignedByUserId.value
	}

	get installedVersionValue(): string | null {
		return this.installedVersion.value
	}

	get statusValue(): SoftwareAssignmentStatusEnum {
		return this.status.value
	}

	get assignedAtValue(): Date {
		return this.assignedAt
	}

	get unassignedAtValue(): Date | null {
		return this.unassignedAt
	}

	get notesValue(): string | null {
		return this.notes.value
	}

	get versionValue(): number {
		return this.version.value
	}
}
