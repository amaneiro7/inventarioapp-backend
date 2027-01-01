import { User } from '../domain/entity/User'
import { UserId } from '../domain/valueObject/UserId'
import { UserStatusEnum } from '../domain/valueObject/UserStatus'
import { UserTypeEnum } from '../domain/valueObject/UserType'
import { ADMIN_ROLE_ID } from '../../Role/domain/RoleOptions'
import { UserDoesNotExistError } from '../domain/Errors/UserDoesNotExistError'
import { RoleExistenceChecker } from '../../Role/domain/service/RoleExistanceChecker'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { type TokenDenylistService } from '../../../Auth/domain/service/TokenDenylistService'
import { type UserRepository } from '../domain/Repository/UserRepository'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type RoleRepository } from '../../Role/domain/repository/RoleRepository'
import { type UserParams } from '../domain/entity/User.dto'
import { type EventBus } from '../../../Shared/domain/event/EventBus'

export class UserUpdater {
	private readonly userRepository: UserRepository
	private readonly roleExistenceChecker: RoleExistenceChecker
	private readonly eventBus: EventBus
	private readonly tokenDenylistService?: TokenDenylistService
	constructor({
		userRepository,
		roleRepository,
		eventBus,
		tokenDenylistService
	}: {
		userRepository: UserRepository
		roleRepository: RoleRepository
		eventBus: EventBus
		tokenDenylistService?: TokenDenylistService
	}) {
		this.userRepository = userRepository
		this.roleExistenceChecker = new RoleExistenceChecker(roleRepository)
		this.eventBus = eventBus
		this.tokenDenylistService = tokenDenylistService
	}

	async run({
		id,
		params,
		user
	}: {
		id: Primitives<UserId>
		params: Partial<UserParams>
		user?: JwtPayloadUser
	}): Promise<void> {
		const userId = new UserId(id)
		const existingUser = await this.userRepository.findById(userId.value)

		if (!existingUser) {
			throw new UserDoesNotExistError(id)
		}

		const userEntity = User.fromPrimitives(existingUser)
		const targetIsAdmin = String(userEntity.roleValue) === String(ADMIN_ROLE_ID)
		const targetIsSystem = userEntity.userTypeValue === UserTypeEnum.SYSTEM

		if (user && String(user.roleId) !== String(ADMIN_ROLE_ID)) {
			if (targetIsAdmin || targetIsSystem) {
				throw new ForbiddenError('Solo un administrador puede modificar cuentas con rol Admin o tipo SYSTEM.')
			}
			if (
				(params.roleId !== undefined && Number(params.roleId) === ADMIN_ROLE_ID) ||
				params.userType === UserTypeEnum.SYSTEM
			) {
				throw new ForbiddenError('Solo un administrador puede asignar el rol Admin o el tipo SYSTEM.')
			}
		}

		if (
			targetIsAdmin &&
			userEntity.statusValue === UserStatusEnum.ACTIVE &&
			params.roleId !== undefined &&
			Number(params.roleId) !== ADMIN_ROLE_ID &&
			typeof this.userRepository.countActiveAdmins === 'function'
		) {
			const activeAdmins = await this.userRepository.countActiveAdmins()
			if (activeAdmins <= 1) {
				throw new InvalidArgumentError(
					'No se puede cambiar el rol del último administrador activo del sistema.'
				)
			}
		}

		let hasChanges = false

		if (params.roleId !== undefined && String(userEntity.roleValue) !== String(params.roleId)) {
			await this.roleExistenceChecker.ensureExist(Number(params.roleId))
			userEntity.updateRole(Number(params.roleId))
			hasChanges = true
		}
		if (params.userType !== undefined && userEntity.userTypeValue !== params.userType) {
			userEntity.updateUserType(params.userType)
			hasChanges = true
		}
		// Save the updated entity only if it has changed
		if (hasChanges) {
			await this.userRepository.save(userEntity.toPrimitives())
			await this.tokenDenylistService?.revokeUserSessions(userEntity.idValue)
			await this.eventBus.publish(userEntity.pullDomainEvents())
		}
	}
}
