import { User } from '../domain/entity/User'
import { UserDoesNotExistError } from '../domain/Errors/UserDoesNotExistError'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { UserId } from '../domain/valueObject/UserId'
import { PasswordService } from '../domain/service/PasswordService'
import { InvalidCredentialsError } from '../../../Auth/domain/error/InvalidCredentialsError'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type UserRepository } from '../domain/Repository/UserRepository'
import { type EventBus } from '../../../Shared/domain/event/EventBus'

/**
 * @description Use case for changing a user's password.
 */
export class UserChangePassword {
	private readonly userRepository: UserRepository
	private readonly eventBus: EventBus

	constructor({ userRepository, eventBus }: { userRepository: UserRepository; eventBus: EventBus }) {
		this.userRepository = userRepository
		this.eventBus = eventBus
	}

	/**
	 * @description Executes the password change process.
	 * @param {{ payload: JwtPayloadUser; password: string; newPassword: string; reTypePassword: string }} data The data for changing the password.
	 * @returns {Promise<void>} A promise that resolves when the password is successfully changed.
	 * @throws {InvalidArgumentError} If the user payload is invalid, passwords do not match, or old password is incorrect.
	 * @throws {UserDoesNotExistError} If the user does not exist.
	 */
	async run({
		payload,
		password,
		newPassword,
		reTypePassword
	}: {
		payload: JwtPayloadUser
		password: string
		newPassword: string
		reTypePassword: string
	}): Promise<void> {
		if (!payload.sub) {
			throw new InvalidArgumentError('Invalid user payload.')
		}

		const userId = new UserId(payload.sub).value
		const user = await this.userRepository.findById(userId)

		if (!user) {
			throw new UserDoesNotExistError(payload.sub) // Use payload.sub (UserId) for the error
		}

		const isPasswordValid = PasswordService.compare(password, user.password)
		if (!isPasswordValid) {
			throw new InvalidCredentialsError('La contraseña actual es incorrecta.')
		}

		if (newPassword !== reTypePassword) {
			throw new InvalidArgumentError('Las contraseñas no coinciden.')
		}

		const userEntity = User.fromPrimitives(user)
		await userEntity.updatePassword(newPassword)
		await this.userRepository.save(userEntity.toPrimitives())
		await this.eventBus.publish(userEntity.pullDomainEvents())
	}
}
