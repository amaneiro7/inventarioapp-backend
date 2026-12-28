import { UserId } from '../domain/valueObject/UserId'
import { User } from '../domain/entity/User'
import { UserStatusEnum } from '../domain/valueObject/UserStatus'
import { UserTypeEnum } from '../domain/valueObject/UserType'
import { ADMIN_ROLE_ID } from '../../Role/domain/RoleOptions'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { UserDoesNotExistError } from '../domain/Errors/UserDoesNotExistError'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type UserRepository } from '../domain/Repository/UserRepository'
import { type EventBus } from '../../../Shared/domain/event/EventBus'

/**
 * @description Use case for manually unlocking a user's account.
 * This class allows a super admin to unlock a user account that has been locked
 * (e.g., due to too many failed login attempts) or suspended.
 */
export class UserUnlockAccount {
	private readonly userRepository: UserRepository
	private readonly eventBus: EventBus

	constructor({ userRepository, eventBus }: { userRepository: UserRepository; eventBus: EventBus }) {
		this.userRepository = userRepository
		this.eventBus = eventBus
	}

	/**
	 * @description Executes the user unlock process.
	 * 1. Ensures the acting user has super admin privileges.
	 * 2. Finds the user to be unlocked by their ID.
	 * 3. Calls the `unlockAccount` method on the user entity to reset its status.
	 * 4. Persists the changes to the user.
	 * @param {{ user?: JwtPayloadUser; id: Primitives<UserId> }} params The parameters for unlocking the user.
	 * @returns {Promise<void>} A promise that resolves when the user is successfully unlocked.
	 * @throws {InvalidArgumentError} If the calling user does not have super admin privileges.
	 * @throws {UserDoesNotExistError} If the user to be unlocked does not exist.
	 */
	async run({ id, user }: { id: Primitives<UserId>; user?: JwtPayloadUser }): Promise<void> {
		// 1. Validate User existence
		const existingUser = await this.userRepository.findById(id)
		if (!existingUser) {
			throw new UserDoesNotExistError(id)
		}

		const userEntity = User.fromPrimitives(existingUser)

		if (
			user &&
			String(user.roleId) !== String(ADMIN_ROLE_ID) &&
			(String(userEntity.roleValue) === String(ADMIN_ROLE_ID) || userEntity.userTypeValue === UserTypeEnum.SYSTEM)
		) {
			throw new ForbiddenError('Solo un administrador puede gestionar cuentas con rol Admin o tipo SYSTEM.')
		}
		if (userEntity.statusValue !== UserStatusEnum.LOCKED) {
			throw new InvalidArgumentError(
				`El usuario con ID ${id} no está bloqueado. Estado actual: ${userEntity.statusValue}.`
			)
		}

		// Unlock the user account
		userEntity.unlockAccount()
		await this.userRepository.save(userEntity.toPrimitives())
		await this.eventBus.publish(userEntity.pullDomainEvents())
	}
}
