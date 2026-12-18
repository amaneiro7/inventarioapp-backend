import { Employee } from '../domain/entity/Employee'
import { EmployeeDoesNotExistError } from '../domain/Errors/EmployeeDoesNotExistError'
import { EmployeeId } from '../domain/valueObject/EmployeeId'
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

		const employeeEntity = Employee.fromPrimitives(employee)
		employeeEntity.delete()

		await this.employeeRepository.remove(employeeId)
		await this.eventBus.publish(employeeEntity.pullDomainEvents())
	}
}
