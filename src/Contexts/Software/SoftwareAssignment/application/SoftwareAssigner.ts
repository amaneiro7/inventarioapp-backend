import { type Transaction } from 'sequelize'
import { sequelize } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { StatusOptions } from '../../../Device/Status/domain/StatusOptions'
import { DeviceDoesNotExistError } from '../../../Device/Device/domain/errors/DeviceDoesNotExistError'
import { type DeviceRepository } from '../../../Device/Device/domain/repository/DeviceRepository'
import { EmployeeDoesNotExistError } from '../../../employee/Employee/domain/Errors/EmployeeDoesNotExistError'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { SoftwareApprovalStatusEnum } from '../../Software/domain/entity/Software.dto'
import { SoftwareDoesNotExistError } from '../../Software/domain/errors/SoftwareErrors'
import { type SoftwareRepository } from '../../Software/domain/repository/SoftwareRepository'
import { SoftwareLicense } from '../../SoftwareLicense/domain/entity/SoftwareLicense'
import { SoftwareLicenseDoesNotExistError } from '../../SoftwareLicense/domain/errors/SoftwareLicenseErrors'
import { type SoftwareLicenseRepository } from '../../SoftwareLicense/domain/repository/SoftwareLicenseRepository'
import { SoftwareAssignment } from '../domain/entity/SoftwareAssignment'
import { SoftwareAssignmentStatusEnum, type SoftwareAssignmentParams } from '../domain/entity/SoftwareAssignment.dto'
import { type SoftwareAssignmentRepository } from '../domain/repository/SoftwareAssignmentRepository'

export type AssignSoftwareInput = Omit<SoftwareAssignmentParams, 'assignedByUserId' | 'status'>

/**
 * @class SoftwareAssigner
 * @description Assigns a software (and optional license with transactional seat-quota lock) to a Device and/or Employee.
 */
export class SoftwareAssigner {
	private readonly softwareRepository: SoftwareRepository
	private readonly softwareLicenseRepository: SoftwareLicenseRepository
	private readonly softwareAssignmentRepository: SoftwareAssignmentRepository
	private readonly deviceRepository: DeviceRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly eventBus: EventBus

	constructor({
		softwareRepository,
		softwareLicenseRepository,
		softwareAssignmentRepository,
		deviceRepository,
		employeeRepository,
		eventBus
	}: {
		softwareRepository: SoftwareRepository
		softwareLicenseRepository: SoftwareLicenseRepository
		softwareAssignmentRepository: SoftwareAssignmentRepository
		deviceRepository: DeviceRepository
		employeeRepository: EmployeeRepository
		eventBus: EventBus
	}) {
		this.softwareRepository = softwareRepository
		this.softwareLicenseRepository = softwareLicenseRepository
		this.softwareAssignmentRepository = softwareAssignmentRepository
		this.deviceRepository = deviceRepository
		this.employeeRepository = employeeRepository
		this.eventBus = eventBus
	}

	async run({ params, user }: { params: AssignSoftwareInput; user?: JwtPayloadUser }): Promise<void> {
		if (!user?.sub) {
			throw new InvalidArgumentError('Usuario autenticado requerido para asignar software.')
		}

		const assignmentEntity = SoftwareAssignment.create({
			...params,
			status: SoftwareAssignmentStatusEnum.ACTIVE,
			assignedByUserId: user.sub
		})

		const software = await this.softwareRepository.findById(assignmentEntity.softwareIdValue)
		if (!software) {
			throw new SoftwareDoesNotExistError(assignmentEntity.softwareIdValue)
		}
		if (!software.isActive) {
			throw new InvalidArgumentError(`El software '${software.name}' está inactivo y no puede ser asignado.`)
		}
		if (
			software.approvalStatus === SoftwareApprovalStatusEnum.PROHIBITED ||
			software.approvalStatus === SoftwareApprovalStatusEnum.DEPRECATED
		) {
			throw new InvalidArgumentError(
				`El software '${software.name}' tiene estado '${software.approvalStatus}' y no puede ser asignado.`
			)
		}

		if (assignmentEntity.deviceIdValue) {
			const device = await this.deviceRepository.findById(assignmentEntity.deviceIdValue)
			if (!device) {
				throw new DeviceDoesNotExistError(assignmentEntity.deviceIdValue)
			}
			if (device.statusId === StatusOptions.DESINCORPORADO) {
				throw new InvalidArgumentError('No se puede asignar software a un equipo desincorporado.')
			}
		}

		if (assignmentEntity.employeeIdValue) {
			const employee = await this.employeeRepository.findById(assignmentEntity.employeeIdValue)
			if (!employee) {
				throw new EmployeeDoesNotExistError({ id: assignmentEntity.employeeIdValue })
			}
			if (!employee.isStillWorking) {
				throw new InvalidArgumentError('No se puede asignar software a un empleado desvinculado.')
			}
		}

		await sequelize.transaction(async (transaction: Transaction) => {
			const duplicate = await this.softwareAssignmentRepository.findActiveDuplicate({
				softwareId: assignmentEntity.softwareIdValue,
				deviceId: assignmentEntity.deviceIdValue,
				employeeId: assignmentEntity.employeeIdValue,
				transaction
			})
			if (duplicate) {
				throw new InvalidArgumentError(
					'Ya existe una asignación activa de este software para el destino indicado.'
				)
			}

			if (assignmentEntity.softwareLicenseIdValue) {
				const licenseDto = await this.softwareLicenseRepository.findById(
					assignmentEntity.softwareLicenseIdValue,
					transaction
				)
				if (!licenseDto) {
					throw new SoftwareLicenseDoesNotExistError(assignmentEntity.softwareLicenseIdValue)
				}
				if (licenseDto.softwareId !== assignmentEntity.softwareIdValue) {
					throw new InvalidArgumentError('La licencia seleccionada no corresponde al software indicado.')
				}

				const activeSeats = await this.softwareLicenseRepository.countActiveAssignments(
					licenseDto.id,
					transaction
				)
				const licenseEntity = SoftwareLicense.fromPrimitives(licenseDto)
				licenseEntity.ensureCanBeAssigned(activeSeats)
			}

			await this.softwareAssignmentRepository.save(assignmentEntity.toPrimitives(), transaction)
		})

		await this.eventBus.publish(assignmentEntity.pullDomainEvents())
	}
}
