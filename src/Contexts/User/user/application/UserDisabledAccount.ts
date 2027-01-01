import { User } from '../domain/entity/User'
import { UserStatusEnum } from '../domain/valueObject/UserStatus'
import { UserTypeEnum } from '../domain/valueObject/UserType'
import { ADMIN_ROLE_ID } from '../../Role/domain/RoleOptions'
import { UserDoesNotExistError } from '../domain/Errors/UserDoesNotExistError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type TokenDenylistService } from '../../../Auth/domain/service/TokenDenylistService'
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
	private readonly tokenDenylistService?: TokenDenylistService
	constructor({
		userRepository,
		eventBus,
		tokenDenylistService
	}: {
		userRepository: UserRepository
		employeeRepository?: EmployeeRepository
		eventBus: EventBus
		tokenDenylistService?: TokenDenylistService
	}) {
		this.userRepository = userRepository
		this.eventBus = eventBus
		this.tokenDenylistService = tokenDenylistService
	}

	async run({ id, user }: { id: Primitives<UserId>; user?: JwtPayloadUser }): Promise<void> {
		const existingUser = await this.userRepository.findById(id)
		if (!existingUser) {
			throw new UserDoesNotExistError(id)
		}

		const userEntity = User.fromPrimitives(existingUser)

		if (user && user.sub === userEntity.idValue) {
			throw new InvalidArgumentError('No puedes deshabilitar tu propia cuenta de usuario.')
		}

		const targetIsAdmin = String(userEntity.roleValue) === String(ADMIN_ROLE_ID)
		const targetIsSystem = userEntity.userTypeValue === UserTypeEnum.SYSTEM

		if (user && String(user.roleId) !== String(ADMIN_ROLE_ID) && (targetIsAdmin || targetIsSystem)) {
			throw new ForbiddenError('Solo un administrador puede deshabilitar cuentas con rol Admin o tipo SYSTEM.')
		}

		if (
			targetIsAdmin &&
			userEntity.statusValue === UserStatusEnum.ACTIVE &&
			typeof this.userRepository.countActiveAdmins === 'function'
		) {
			const activeAdmins = await this.userRepository.countActiveAdmins()
			if (activeAdmins <= 1) {
				throw new InvalidArgumentError('No se puede deshabilitar el último administrador activo del sistema.')
			}
		}

		userEntity.desactivateAccount()

		await this.userRepository.save(userEntity.toPrimitives())
		await this.tokenDenylistService?.revokeUserSessions(userEntity.idValue)
		await this.eventBus.publish(userEntity.pullDomainEvents())
	}
}
