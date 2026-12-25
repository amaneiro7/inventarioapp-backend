import { User } from '../domain/entity/User'
import { UserDoesNotExistError } from '../domain/Errors/UserDoesNotExistError'
import { type UserId } from '../domain/valueObject/UserId'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type UserRepository } from '../domain/Repository/UserRepository'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { EventBus } from '../../../Shared/domain/event/EventBus'

/**
 * @description Use case for suspending a user account without mutating the employee's labor type.
 */
export class UserDisabledAccount {
	private readonly userRepository: UserRepository
	private readonly eventBus: EventBus
	constructor({
		userRepository,
		eventBus
	}: {
		userRepository: UserRepository
		employeeRepository?: EmployeeRepository
		eventBus: EventBus
	}) {
		this.userRepository = userRepository
		this.eventBus = eventBus
	}

	async run({ id }: { id: Primitives<UserId> }): Promise<void> {
		const existingUser = await this.userRepository.findById(id)
		if (!existingUser) {
			throw new UserDoesNotExistError(id)
		}

		const userEntity = User.fromPrimitives(existingUser)
		userEntity.desactivateAccount()

		await this.userRepository.save(userEntity.toPrimitives())
		await this.eventBus.publish(userEntity.pullDomainEvents())
	}
}
