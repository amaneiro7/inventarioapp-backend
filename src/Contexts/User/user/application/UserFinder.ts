import { UserDoesNotExistError } from '../domain/Errors/UserDoesNotExistError'
import { ADMIN_ROLE_ID } from '../../Role/domain/RoleOptions'
import { UserTypeEnum } from '../domain/valueObject/UserType'
import type { JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import type { UserRepository } from '../domain/Repository/UserRepository'
import type { UserDto } from '../domain/entity/User.dto'
import type { Primitives } from '../../../Shared/domain/value-object/Primitives'
import type { UserId } from '../domain/valueObject/UserId'

/**
 * @description Use case for finding a user by ID. Hides Admin accounts from non-Admin actors.
 */
export class UserFinder {
	private readonly userRepository: UserRepository

	constructor({ userRepository }: { userRepository: UserRepository }) {
		this.userRepository = userRepository
	}

	async run({
		id,
		skipAdminCheck = false,
		user
	}: {
		id: Primitives<UserId>
		skipAdminCheck?: boolean
		user?: JwtPayloadUser
	}): Promise<UserDto> {
		const foundUser = await this.userRepository.findById(id)

		if (!foundUser) {
			throw new UserDoesNotExistError()
		}

		const canViewAdmin = skipAdminCheck || (user ? String(user.roleId) === String(ADMIN_ROLE_ID) : false)
		if (!canViewAdmin && String(foundUser.roleId) === String(ADMIN_ROLE_ID)) {
			throw new UserDoesNotExistError()
		}

		return {
			id: foundUser.id,
			userName: foundUser.employee.userName,
			employeeId: foundUser.employeeId,
			roleId: foundUser.roleId,
			userType: foundUser.userType ?? UserTypeEnum.STAFF,
			status: foundUser.status,
			passwordChangeAt: foundUser.passwordChangeAt,
			passwordNeverExpires: foundUser.passwordNeverExpires,
			lastLoginAt: foundUser.lastLoginAt,
			lastLoginIp: foundUser.lastLoginIp,
			employee: foundUser.employee,
			role: foundUser.role
		}
	}
}
