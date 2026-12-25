import { User } from '../domain/entity/User'
import { UserStatusEnum } from '../domain/valueObject/UserStatus'
import { UserTypeEnum } from '../domain/valueObject/UserType'
import { EmployeeDoesNotExistError } from '../../../employee/Employee/domain/Errors/EmployeeDoesNotExistError'
import { UserDoesNotExistError } from '../domain/Errors/UserDoesNotExistError'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { AppSettingKeys } from '../../../AppSettings/domain/entity/SettingsKeys'
import { type UserId } from '../domain/valueObject/UserId'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type UserRepository } from '../domain/Repository/UserRepository'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { type SettingsFinder } from '../../../AppSettings/application/SettingsFinder'
import { EventBus } from '../../../Shared/domain/event/EventBus'

/**
 * @description Use case for reactivating a suspended user account without mutating employee.type.
 */
export class UserReactivateAccount {
	private readonly userRepository: UserRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly settingsFinder: SettingsFinder
	private readonly eventBus: EventBus
	constructor({
		userRepository,
		employeeRepository,
		eventBus,
		settingsFinder
	}: {
		userRepository: UserRepository
		employeeRepository: EmployeeRepository
		settingsFinder: SettingsFinder
		eventBus: EventBus
	}) {
		this.userRepository = userRepository
		this.employeeRepository = employeeRepository
		this.settingsFinder = settingsFinder
		this.eventBus = eventBus
	}

	async run({ id }: { id: Primitives<UserId> }): Promise<void> {
		const existingUser = await this.userRepository.findById(id)
		if (!existingUser) {
			throw new UserDoesNotExistError(id)
		}

		const userEntity = User.fromPrimitives(existingUser)

		if (userEntity.statusValue !== UserStatusEnum.SUSPENDED) {
			throw new InvalidArgumentError(
				`El usuario con ID ${id} no está suspendido. Estado actual: ${userEntity.statusValue}.`
			)
		}

		const employee = await this.employeeRepository.findById(userEntity.employeeValue)
		if (!employee) {
			throw new EmployeeDoesNotExistError({ id: userEntity.employeeValue })
		}
		if (!employee.isStillWorking) {
			throw new InvalidArgumentError(
				`No se puede reactivar la cuenta porque el empleado '${employee.userName}' está desvinculado.`
			)
		}

		userEntity.reactivateAccount()
		if (userEntity.userTypeValue !== UserTypeEnum.PORTAL) {
			const settings = await this.settingsFinder.run({ key: AppSettingKeys.SECURITY.DEFAULT_PASSWORD_HASH })
			userEntity.resetPasswordFromHash(settings.value as string)
		}

		await this.userRepository.save(userEntity.toPrimitives())
		await this.eventBus.publish(userEntity.pullDomainEvents())
	}
}
