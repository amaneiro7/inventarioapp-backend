import { User } from '../../User/user/domain/entity/User'
import { UserId } from '../../User/user/domain/valueObject/UserId'
import {
	generateAccessToken,
	generateChangePasswordToken,
	generateRefreshToken,
	type JwtPayloadUser
} from '../domain/service/GenerateToken'
import { buildAuthResponse } from '../domain/service/buildAuthResponse'
import { UserDoesNotExistError } from '../../User/user/domain/Errors/UserDoesNotExistError'
import { EmployeeTypesEnum } from '../../employee/Employee/domain/valueObject/EmployeeType'
import { UserStatusEnum } from '../../User/user/domain/valueObject/UserStatus'
import { PasswordExpiredError } from '../domain/error/PasswordExpiredError'
import { SettingsFinder } from '../../AppSettings/application/SettingsFinder'
import { AppSettingDefaults, AppSettingKeys } from '../../AppSettings/domain/entity/SettingsKeys'
import { GUEST_ROLE_ID, ROLES_MAP } from '../../User/Role/domain/RoleOptions'
import type { UserRepository } from '../../User/user/domain/Repository/UserRepository'
import type { AuthResponseDto } from '../domain/entity/Auth.dto'
import type { EmployeeRepository } from '../../employee/Employee/domain/Repository/EmployeeRepository'
import type { User as UserDto } from '../../User/user/domain/entity/User.dto'

/**
 * @class AuthRefreshTokenUseCase
 * @description Use case for refreshing access tokens. It enhances security by ensuring that the user
 * associated with the refresh token exists and is active. It generates a new set of access and
 * refresh tokens upon successful validation.
 */
export class AuthRefreshTokenUseCase {
	// Declare userRepository as a class property
	private readonly userRepository: UserRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly settingsFinder: SettingsFinder
	constructor({
		userRepository,
		employeeRepository,
		settingsFinder
	}: {
		userRepository: UserRepository
		employeeRepository: EmployeeRepository
		settingsFinder: SettingsFinder
	}) {
		// Assign the passed userRepository to the class property
		this.userRepository = userRepository
		this.employeeRepository = employeeRepository
		this.settingsFinder = settingsFinder
	}

	/**
	 * @method run
	 * @description Refreshes an access token using the payload from a validated refresh token.
	 * This process involves verifying the user's existence and then generating new tokens.
	 * @param {JwtPayloadUser} jwtToken - The decoded payload of the refresh token.
	 * @returns {Promise<AuthResponseDto>} A promise that resolves to the authentication response with new tokens.
	 * @throws {UserDoesNotExistError} If the user associated with the token does not exist.
	 */
	async run(jwtToken: JwtPayloadUser): Promise<AuthResponseDto> {
		const id = new UserId(jwtToken.sub).value

		if (jwtToken.authMethod === 'ldap') {
			return this.refreshLdapSession(id, jwtToken.employeeId)
		}

		return this.refreshLocalSession(id)
	}

	private async refreshLdapSession(userId: string, employeeId: string): Promise<AuthResponseDto> {
		const existingUser = await this.userRepository.findById(userId)

		if (existingUser) {
			if (existingUser.status !== UserStatusEnum.ACTIVE || !existingUser.employee?.isStillWorking) {
				throw new UserDoesNotExistError()
			}

			return this.buildTokensResponse({
				...existingUser,
				passwordNeverExpires: true,
				authMethod: 'ldap'
			})
		}

		const employee = await this.employeeRepository.findById(employeeId)
		if (!employee || !employee.isStillWorking) {
			throw new UserDoesNotExistError()
		}

		const virtualUser: UserDto = {
			id: employee.id,
			employeeId: employee.id,
			roleId: String(GUEST_ROLE_ID),
			status: UserStatusEnum.ACTIVE,
			password: '',
			passwordChangeAt: new Date(),
			passwordNeverExpires: true,
			lastLoginAt: new Date(),
			lastLoginIp: null,
			failedAttemps: 0,
			lockoutUntil: null,
			passwordHistory: [],
			passwordExpired: false,
			authMethod: 'ldap',
			role: { id: GUEST_ROLE_ID, name: ROLES_MAP[GUEST_ROLE_ID] },
			employee
		}

		return this.buildTokensResponse(virtualUser)
	}

	private async refreshLocalSession(userId: string): Promise<AuthResponseDto> {
		const user = await this.userRepository.findById(userId)

		if (
			!user ||
			user.status !== UserStatusEnum.ACTIVE ||
			!user.employee ||
			user.employee.type !== EmployeeTypesEnum.SERVICE ||
			!user.employee.isStillWorking
		) {
			throw new UserDoesNotExistError()
		}

		const userEntity = User.fromPrimitives(user)
		const daysToExpire = await this.settingsFinder.findAsNumber({
			key: AppSettingKeys.SECURITY.PASSWORD_EXPIRY_DAYS,
			fallback: AppSettingDefaults.SECURITY.PASSWORD_EXPIRY_DAYS
		})

		if (userEntity.isPasswordExpired(daysToExpire)) {
			const temporaryToken = generateChangePasswordToken(user)
			throw new PasswordExpiredError(temporaryToken)
		}

		return this.buildTokensResponse(user)
	}

	private buildTokensResponse(user: UserDto): AuthResponseDto {
		const refreshToken = generateRefreshToken(user)
		const accessToken = generateAccessToken(user)
		return buildAuthResponse({ user, accessToken, refreshToken })
	}
}
