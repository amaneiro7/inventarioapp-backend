import { User } from '../domain/entity/User'
import { UserId } from '../domain/valueObject/UserId'
import { UserTypeEnum } from '../domain/valueObject/UserType'
import { ADMIN_ROLE_ID } from '../../Role/domain/RoleOptions'
import { UserDoesNotExistError } from '../domain/Errors/UserDoesNotExistError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { AppSettingKeys } from '../../../AppSettings/domain/entity/SettingsKeys'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type TokenDenylistService } from '../../../Auth/domain/service/TokenDenylistService'
import { type UserRepository } from '../domain/Repository/UserRepository'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type SettingsFinder } from '../../../AppSettings/application/SettingsFinder'
import { type EventBus } from '../../../Shared/domain/event/EventBus'

/**
 * @description Use case for resetting a user's password to a default value.
 */
export class UserResetPassword {
	private readonly userRepository: UserRepository
	private readonly settingsFinder: SettingsFinder
	private readonly eventBus: EventBus
	private readonly tokenDenylistService?: TokenDenylistService

	constructor({
		userRepository,
		settingsFinder,
		eventBus,
		tokenDenylistService
	}: {
		userRepository: UserRepository
		settingsFinder: SettingsFinder
		eventBus: EventBus
		tokenDenylistService?: TokenDenylistService
	}) {
		this.userRepository = userRepository
		this.settingsFinder = settingsFinder
		this.eventBus = eventBus
		this.tokenDenylistService = tokenDenylistService
	}

	/**
	 * @description Executes the password reset process.
	 * @param {{ id: Primitives<UserId>; user?: JwtPayloadUser }} params The parameters for resetting the password.
	 * @returns {Promise<void>} A promise that resolves when the password is successfully reset.
	 * @throws {InvalidArgumentError} If the calling user does not have super admin privileges.
	 * @throws {UserDoesNotExistError} If the user to reset the password for does not exist.
	 */
	async run({ id, user }: { id: Primitives<UserId>; user?: JwtPayloadUser }): Promise<void> {
		const userId = new UserId(id).value
		const userToResetPassword = await this.userRepository.findById(userId)

		if (!userToResetPassword) {
			throw new UserDoesNotExistError(id) // Use id for the error
		}

		const userEntity = User.fromPrimitives(userToResetPassword)

		if (
			user &&
			String(user.roleId) !== String(ADMIN_ROLE_ID) &&
			(String(userEntity.roleValue) === String(ADMIN_ROLE_ID) || userEntity.userTypeValue === UserTypeEnum.SYSTEM)
		) {
			throw new ForbiddenError('Solo un administrador puede gestionar cuentas con rol Admin o tipo SYSTEM.')
		}

		const settings = await this.settingsFinder.run({ key: AppSettingKeys.SECURITY.DEFAULT_PASSWORD_HASH })
		userEntity.resetPasswordFromHash(settings.value as string)

		await this.userRepository.save(userEntity.toPrimitives())
		await this.tokenDenylistService?.revokeUserSessions(userEntity.idValue)
		await this.eventBus.publish(userEntity.pullDomainEvents())
	}
}
