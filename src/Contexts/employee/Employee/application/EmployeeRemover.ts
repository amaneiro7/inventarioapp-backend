import { Employee } from '../domain/entity/Employee'
import { EmployeeDoesNotExistError } from '../domain/Errors/EmployeeDoesNotExistError'
import { EmployeeId } from '../domain/valueObject/EmployeeId'
import { ApiError } from '../../../Shared/domain/errors/ApiError'
import httpStatus from '../../../Shared/infrastructure/utils/http-status'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type EmployeeRepository } from '../domain/Repository/EmployeeRepository'
import { type EventBus } from '../../../Shared/domain/event/EventBus'

/**
 * @description Use case for removing an Employee entity.
 */
export class EmployeeRemover {
	private readonly employeeRepository: EmployeeRepository
	private readonly eventBus: EventBus

	constructor({ employeeRepository, eventBus }: { employeeRepository: EmployeeRepository; eventBus: EventBus }) {
		this.employeeRepository = employeeRepository
		this.eventBus = eventBus
	}

	/**
	 * @description Executes the employee removal process.
	 * @param {{ id: Primitives<EmployeeId> }} params The parameters for removing the employee.
	 * @returns {Promise<void>} A promise that resolves when the employee is successfully removed.
	 */
	async run({ id }: { id: Primitives<EmployeeId> }): Promise<void> {
		const employeeId = new EmployeeId(id).value
		const employee = await this.employeeRepository.findById(employeeId)

		if (!employee) {
			throw new EmployeeDoesNotExistError({ id })
		}

		if (this.employeeRepository.countDependencies) {
			const { assignedDevices, linkedUsers } = await this.employeeRepository.countDependencies(employeeId)
			if (assignedDevices > 0) {
				throw new ApiError(
					httpStatus[409].statusCode,
					`No se puede eliminar el empleado porque tiene ${assignedDevices} dispositivo(s) asignado(s). Desasigne los equipos o marque al empleado como inactivo.`
				)
			}
			if (linkedUsers > 0) {
				throw new ApiError(
					httpStatus[409].statusCode,
					'No se puede eliminar el empleado porque tiene una cuenta de usuario vinculada. Desactive la cuenta o marque al empleado como inactivo.'
				)
			}
		}

		const employeeEntity = Employee.fromPrimitives(employee)
		employeeEntity.delete()

		await this.employeeRepository.remove(employeeId)
		await this.eventBus.publish(employeeEntity.pullDomainEvents())
	}
}
