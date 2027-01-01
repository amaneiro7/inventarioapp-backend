import { User } from '../domain/entity/User'
import { UserId } from '../domain/valueObject/UserId'
import { UserStatusEnum } from '../domain/valueObject/UserStatus'
import { UserDoesNotExistError } from '../domain/Errors/UserDoesNotExistError'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { type TokenDenylistService } from '../../../Auth/domain/service/TokenDenylistService'
import { type UserRepository } from '../domain/Repository/UserRepository'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type EventBus } from '../../../Shared/domain/event/EventBus'

interface ForceChangePasswordParams {
	newPassword: string
	reTypePassword: string
	user: JwtPayloadUser
	rawToken?: string
}

/**
 * @description Use case for forcing a user to change their expired password.
 * It uses a temporary token for authorization and revokes it after success.
 */
export class UserForceChangePassword {
	private readonly userRepository: UserRepository
	private readonly eventBus: EventBus
	private readonly tokenDenylistService?: TokenDenylistService

	constructor({
		userRepository,
		eventBus,
		tokenDenylistService
	}: {
		userRepository: UserRepository
		eventBus: EventBus
		tokenDenylistService?: TokenDenylistService
	}) {
		this.userRepository = userRepository
		this.eventBus = eventBus
		this.tokenDenylistService = tokenDenylistService
	}

	/**
	 * @description Executes the password change process.
	 * @param {ForceChangePasswordParams} params The parameters for changing the password.
	 * @returns {Promise<void>}
	 * @throws {InvalidArgumentError} If passwords do not match.
	 * @throws {UserDoesNotExistError} If the user from the token is not found.
	 * @throws {ForbiddenError} If the user account is not active.
	 */
	async run({ newPassword, reTypePassword, user, rawToken }: ForceChangePasswordParams): Promise<void> {
		if (newPassword !== reTypePassword) {
			throw new InvalidArgumentError('Las contraseñas no coinciden.')
		}

		const userId = new UserId(user.sub).value
		const foundUser = await this.userRepository.findById(userId)

		if (!foundUser) {
			throw new UserDoesNotExistError()
		}

		const userEntity = User.fromPrimitives(foundUser)
		if (userEntity.statusValue !== UserStatusEnum.ACTIVE) {
			throw new ForbiddenError('La cuenta de usuario no está activa y no puede cambiar la contraseña.')
		}

		await userEntity.updatePassword(newPassword)

		await this.userRepository.save(userEntity.toPrimitives())
		await this.tokenDenylistService?.revokeUserSessions(userEntity.idValue)
		await this.eventBus.publish(userEntity.pullDomainEvents())

		if (rawToken && this.tokenDenylistService) {
			const remainingSeconds = user.exp ? Math.max(1, Math.ceil(user.exp - Date.now() / 1000)) : 600
			await this.tokenDenylistService.addToDenylist(rawToken, remainingSeconds)
		}
	}
}
