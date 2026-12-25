import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { StatusOptions } from '../../../Device/Status/domain/StatusOptions'
import { DeviceDoesNotExistError } from '../../../Device/Device/domain/errors/DeviceDoesNotExistError'
import { type DeviceRepository } from '../../../Device/Device/domain/repository/DeviceRepository'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { type SoftwareAssigner } from '../../SoftwareAssignment/application/SoftwareAssigner'
import { type SoftwareAssignmentRepository } from '../../SoftwareAssignment/domain/repository/SoftwareAssignmentRepository'
import { type SoftwareProfileDto, type SoftwareProfileItemDto } from '../domain/entity/SoftwareProfile.dto'
import { SoftwareProfileDoesNotExistError } from '../domain/errors/SoftwareProfileErrors'
import { SoftwareProfileAppliedDomainEvent } from '../domain/event/SoftwareProfileEvents'
import { type SoftwareProfileRepository } from '../domain/repository/SoftwareProfileRepository'

export interface MergedProfileRequirement {
	softwareId: string
	softwareName?: string
	defaultLicenseId: string | null
	isRequired: boolean
	fromProfileIds: string[]
}

export function mergeProfileRequirements(profiles: SoftwareProfileDto[]): MergedProfileRequirement[] {
	const map = new Map<string, MergedProfileRequirement>()
	for (const profile of profiles) {
		for (const item of profile.items ?? []) {
			const existing = map.get(item.softwareId)
			if (!existing) {
				map.set(item.softwareId, {
					softwareId: item.softwareId,
					softwareName: (item as SoftwareProfileItemDto).software?.name,
					defaultLicenseId: item.defaultLicenseId ?? null,
					isRequired: item.isRequired ?? true,
					fromProfileIds: [profile.id]
				})
			} else {
				existing.isRequired = existing.isRequired || (item.isRequired ?? true)
				if (!existing.defaultLicenseId && item.defaultLicenseId) {
					existing.defaultLicenseId = item.defaultLicenseId
				}
				if (!existing.fromProfileIds.includes(profile.id)) {
					existing.fromProfileIds.push(profile.id)
				}
			}
		}
	}
	return [...map.values()]
}

export class SoftwareProfileApplier {
	private readonly softwareProfileRepository: SoftwareProfileRepository
	private readonly deviceRepository: DeviceRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly softwareAssignmentRepository: SoftwareAssignmentRepository
	private readonly softwareAssigner: SoftwareAssigner
	private readonly eventBus: EventBus

	constructor({
		softwareProfileRepository,
		deviceRepository,
		employeeRepository,
		softwareAssignmentRepository,
		softwareAssigner,
		eventBus
	}: {
		softwareProfileRepository: SoftwareProfileRepository
		deviceRepository: DeviceRepository
		employeeRepository: EmployeeRepository
		softwareAssignmentRepository: SoftwareAssignmentRepository
		softwareAssigner: SoftwareAssigner
		eventBus: EventBus
	}) {
		this.softwareProfileRepository = softwareProfileRepository
		this.deviceRepository = deviceRepository
		this.employeeRepository = employeeRepository
		this.softwareAssignmentRepository = softwareAssignmentRepository
		this.softwareAssigner = softwareAssigner
		this.eventBus = eventBus
	}

	async run({
		deviceId,
		profileIds,
		onlyRequired = false,
		user
	}: {
		deviceId: string
		profileIds?: string[]
		onlyRequired?: boolean
		user?: JwtPayloadUser
	}): Promise<{
		deviceId: string
		profileIds: string[]
		appliedSoftwareIds: string[]
		skippedAlreadyAssignedCount: number
	}> {
		const device = await this.deviceRepository.findById(deviceId)
		if (!device) {
			throw new DeviceDoesNotExistError(deviceId)
		}
		if (device.statusId === StatusOptions.DESINCORPORADO) {
			throw new InvalidArgumentError('No se puede aplicar un perfil de software a un equipo desincorporado.')
		}

		let profiles: SoftwareProfileDto[]
		if (profileIds && profileIds.length > 0) {
			const uniqueIds = [...new Set(profileIds)]
			profiles = await this.softwareProfileRepository.findByIds(uniqueIds)
			const foundSet = new Set(profiles.map(p => p.id))
			const missing = uniqueIds.find(id => !foundSet.has(id))
			if (missing) throw new SoftwareProfileDoesNotExistError(missing)
			const inactive = profiles.find(p => !p.isActive)
			if (inactive) {
				throw new InvalidArgumentError(`El perfil '${inactive.name}' se encuentra inactivo.`)
			}
		} else {
			let cargoId: string | null = device.employee?.cargoId ?? null
			if (!cargoId && device.employeeId) {
				const emp = await this.employeeRepository.findById(device.employeeId)
				cargoId = emp?.cargoId ?? null
			}
			profiles = await this.softwareProfileRepository.findApplicableForDevice({
				cargoId,
				categoryId: device.categoryId
			})
		}

		const merged = mergeProfileRequirements(profiles).filter(req => !onlyRequired || req.isRequired)
		const appliedSoftwareIds: string[] = []
		let skippedAlreadyAssignedCount = 0

		for (const req of merged) {
			const existingActive = await this.softwareAssignmentRepository.findActiveDuplicate({
				softwareId: req.softwareId,
				deviceId,
				employeeId: device.employeeId ?? null
			})
			if (existingActive) {
				skippedAlreadyAssignedCount++
				continue
			}

			await this.softwareAssigner.run({
				params: {
					softwareId: req.softwareId,
					softwareLicenseId: req.defaultLicenseId,
					deviceId,
					employeeId: device.employeeId ?? null,
					installedVersion: null,
					notes: `Aplicado desde perfil(es): ${profiles.map(p => p.name).join(', ')}`
				},
				user
			})
			appliedSoftwareIds.push(req.softwareId)
		}

		const usedProfileIds = profiles.map(p => p.id)
		if (appliedSoftwareIds.length > 0) {
			const appliedEvent = new SoftwareProfileAppliedDomainEvent({
				aggregateId: deviceId,
				deviceId,
				profileIds: usedProfileIds,
				appliedSoftwareIds
			})
			if (user?.sub) {
				Object.assign(appliedEvent, { userId: user.sub })
			}
			await this.eventBus.publish([appliedEvent])
		}

		return {
			deviceId,
			profileIds: usedProfileIds,
			appliedSoftwareIds,
			skippedAlreadyAssignedCount
		}
	}
}
