import { Criteria } from '../../../Shared/domain/criteria/Criteria'
import { Operator } from '../../../Shared/domain/criteria/FilterOperator'
import { DeviceDoesNotExistError } from '../../../Device/Device/domain/errors/DeviceDoesNotExistError'
import { type DeviceRepository } from '../../../Device/Device/domain/repository/DeviceRepository'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { SoftwareAssignmentStatusEnum } from '../../SoftwareAssignment/domain/entity/SoftwareAssignment.dto'
import { type SoftwareAssignmentRepository } from '../../SoftwareAssignment/domain/repository/SoftwareAssignmentRepository'
import { type SoftwareProfileRepository } from '../domain/repository/SoftwareProfileRepository'
import { mergeProfileRequirements, type MergedProfileRequirement } from './SoftwareProfileApplier'

export interface DeviceSoftwareComplianceReport {
	deviceId: string
	cargoId: string | null
	categoryId: string
	isCompliant: boolean
	applicableProfiles: Array<{ id: string; name: string; isBaseDefault: boolean }>
	missingRequired: MergedProfileRequirement[]
	missingOptional: MergedProfileRequirement[]
	extraAssigned: Array<{ assignmentId: string; softwareId: string; softwareName?: string }>
}

export class DeviceSoftwareComplianceChecker {
	private readonly softwareProfileRepository: SoftwareProfileRepository
	private readonly deviceRepository: DeviceRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly softwareAssignmentRepository: SoftwareAssignmentRepository

	constructor({
		softwareProfileRepository,
		deviceRepository,
		employeeRepository,
		softwareAssignmentRepository
	}: {
		softwareProfileRepository: SoftwareProfileRepository
		deviceRepository: DeviceRepository
		employeeRepository: EmployeeRepository
		softwareAssignmentRepository: SoftwareAssignmentRepository
	}) {
		this.softwareProfileRepository = softwareProfileRepository
		this.deviceRepository = deviceRepository
		this.employeeRepository = employeeRepository
		this.softwareAssignmentRepository = softwareAssignmentRepository
	}

	async run({ deviceId }: { deviceId: string }): Promise<DeviceSoftwareComplianceReport> {
		const device = await this.deviceRepository.findById(deviceId)
		if (!device) {
			throw new DeviceDoesNotExistError(deviceId)
		}

		let cargoId: string | null = device.employee?.cargoId ?? null
		if (!cargoId && device.employeeId) {
			const emp = await this.employeeRepository.findById(device.employeeId)
			cargoId = emp?.cargoId ?? null
		}

		const [profiles, assignmentsResult] = await Promise.all([
			this.softwareProfileRepository.findApplicableForDevice({
				cargoId,
				categoryId: device.categoryId
			}),
			this.softwareAssignmentRepository.searchAll(
				Criteria.fromPrimitives(
					[
						{ field: 'deviceId', operator: Operator.EQUAL, value: deviceId },
						{ field: 'status', operator: Operator.EQUAL, value: SoftwareAssignmentStatusEnum.ACTIVE }
					],
					undefined,
					undefined,
					500,
					1
				)
			)
		])

		const merged = mergeProfileRequirements(profiles)
		const expectedSet = new Set(merged.map(m => m.softwareId))
		const assignedSet = new Set(assignmentsResult.data.map(a => a.softwareId))

		const missingRequired = merged.filter(m => m.isRequired && !assignedSet.has(m.softwareId))
		const missingOptional = merged.filter(m => !m.isRequired && !assignedSet.has(m.softwareId))
		const extraAssigned = assignmentsResult.data
			.filter(a => !expectedSet.has(a.softwareId))
			.map(a => ({
				assignmentId: a.id,
				softwareId: a.softwareId,
				softwareName: a.software?.name
			}))

		return {
			deviceId,
			cargoId,
			categoryId: device.categoryId,
			isCompliant: missingRequired.length === 0,
			applicableProfiles: profiles.map(p => ({
				id: p.id,
				name: p.name,
				isBaseDefault: p.isBaseDefault
			})),
			missingRequired,
			missingOptional,
			extraAssigned
		}
	}
}
