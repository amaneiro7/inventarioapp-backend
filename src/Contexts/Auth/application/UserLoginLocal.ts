import { User } from '../../User/user/domain/entity/User'
import { PasswordService } from '../../User/user/domain/service/PasswordService'
import { InvalidCredentialsError } from '../domain/error/InvalidCredentialsError'
import { EmployeeUserName } from '../../employee/Employee/domain/valueObject/EmployeeUsername'
import { EmployeeEmail } from '../../employee/Employee/domain/valueObject/EmployeeEmail'
import { AppSettingDefaults, AppSettingKeys } from '../../AppSettings/domain/entity/SettingsKeys'
import { AccountLockedError } from '../domain/error/AccountLockedError'
import { generateChangePasswordToken } from '../domain/service/GenerateToken'
import { PasswordExpiredError } from '../domain/error/PasswordExpiredError'
import { UserStatusEnum } from '../../User/user/domain/valueObject/UserStatus'
import { UserTypeEnum } from '../../User/user/domain/valueObject/UserType'
import { type EventBus } from '../../Shared/domain/event/EventBus'
import { type SettingsFinder } from '../../AppSettings/application/SettingsFinder'
import { type EmployeeRepository } from '../../employee/Employee/domain/Repository/EmployeeRepository'
import { type User as UserDto } from '../../User/user/domain/entity/User.dto'
import { type UserRepository } from '../../User/user/domain/Repository/UserRepository'
import { type EmployeePrimitives } from '../../employee/Employee/domain/entity/Employee.dto'
import { type Nullable } from '../../Shared/domain/Nullable'
import { type Primitives } from '../../Shared/domain/value-object/Primitives'
import { type LastLoginIp } from '../../User/user/domain/valueObject/LastLoginIp'

/**
 * @class UserLoginLocal
 * @description Handles the local authentication strategy for users. It validates user credentials
 * by checking the employee's username and password against the stored user data.
 */
export class UserLoginLocal {
	private readonly userRepository: UserRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly settingsFinder: SettingsFinder
	private readonly eventBus?: EventBus

	constructor({
		userRepository,
		employeeRepository,
		settingsFinder,
		eventBus
	}: {
		userRepository: UserRepository
		employeeRepository: EmployeeRepository
		settingsFinder: SettingsFinder
		eventBus?: EventBus
	}) {
		this.userRepository = userRepository
		this.employeeRepository = employeeRepository
		this.settingsFinder = settingsFinder
		this.eventBus = eventBus
	}

	/**
	 * @method run
	 * @description Executes the user login process.
	 * @param {object} params - The user's login credentials.
	 * @param {string} params.userNameOrEmail - The employee's username or email.
	 * @param {string} params.password - The user's password.
	 * @returns {Promise<UserDto>} A promise that resolves to the user's data if authentication is successful.
	 * @throws {InvalidCredentialsError} If the username does not exist, the password does not match, or the account is locked/suspended.
	 */
	async run({
		userNameOrEmail,
		password,
		currentIp
	}: {
		userNameOrEmail: string
		password: string
		currentIp?: Primitives<LastLoginIp>
	}): Promise<UserDto> {
		let employee: Nullable<EmployeePrimitives>
		const normalizedInput = userNameOrEmail.trim().toLowerCase()

		// 1. Find employee by userName or email
		if (normalizedInput.includes('@')) {
			// Obtener los dominios permitidos desde la configuración
			const allowedDomains = await this.settingsFinder.findAsArray({
				key: AppSettingKeys.SECURITY.ALLOWED_EMAIL_DOMAINS,
				fallback: [] // Si la configuración no existe, devuelve un array vacío
			})

			const employeeEmail = new EmployeeEmail(normalizedInput, allowedDomains)
			employee = await this.employeeRepository.findByEmail(employeeEmail.value)
		} else {
			const employeeUserName = new EmployeeUserName(normalizedInput)
			employee = await this.employeeRepository.findByUserName(employeeUserName.value)
		}

		if (!employee || !employee.isStillWorking) {
			throw new InvalidCredentialsError()
		}

		// 2. Buscar usuario por employeeId
		const existingUser = await this.userRepository.searchByEmployeeId(employee.id)

		if (!existingUser) {
			throw new InvalidCredentialsError() // Previene la enumeración de usuarios
		}

		const userEntity = User.fromPrimitives(existingUser)
		if (userEntity.statusValue === UserStatusEnum.SUSPENDED || userEntity.userTypeValue === UserTypeEnum.PORTAL) {
			throw new InvalidCredentialsError()
		}
		const { daysToExpire, lockoutTimeInMinutes, maxAttempts } = await this.getLoginPolicySettings()

		// 3. Desbloquear la cuenta únicamente si estaba LOCKED y el tiempo expiró
		if (userEntity.unlockIfTimeExpired()) {
			await this.userRepository.save(userEntity.toPrimitives())
			await this.eventBus?.publish(userEntity.pullDomainEvents())
		}

		// 4. Verificar si la cuenta está bloqueada (después de intentar desbloquear)
		if (userEntity.isLocked()) {
			throw new AccountLockedError(userEntity.lockoutUntilValue)
		}

		// 5. Comparar contraseña
		const isMatch = PasswordService.compare(password, existingUser.password)
		if (!isMatch) {
			// Aumentar intentos y bloquear si es necesario.
			userEntity.increaseFailedAttepns({
				lockoutTimeInMinutes,
				maxAttempts
			})
			await this.userRepository.save(userEntity.toPrimitives())
			await this.eventBus?.publish(userEntity.pullDomainEvents())
			throw new InvalidCredentialsError()
		}

		// 5.1. Verificar si la contraseña ha expirado. Si es así, lanzar un error con un token temporal.
		if (userEntity.isPasswordExpired(daysToExpire)) {
			const temporaryToken = generateChangePasswordToken(existingUser)
			// Lanzamos un error especial que el controlador capturará
			throw new PasswordExpiredError(temporaryToken)
		}

		// 6. Login exitoso
		userEntity.successLogin(currentIp)
		await this.userRepository.save(userEntity.toPrimitives())
		await this.eventBus?.publish(userEntity.pullDomainEvents())

		// 7. Devolver el estado actualizado del usuario
		return {
			...existingUser,
			userType: userEntity.userTypeValue,
			status: userEntity.statusValue,
			failedAttemps: userEntity.failedAttempsValue,
			lockoutUntil: userEntity.lockoutUntilValue,
			lastLoginAt: userEntity.lastLoginAtValue,
			lastLoginIp: userEntity.lastLoginIpValue
		}
	}

	// Ejemplo de servicio de dominio o función privada para encapsular las búsquedas:
	private async getLoginPolicySettings(): Promise<{
		lockoutTimeInMinutes: number
		maxAttempts: number
		daysToExpire: number
	}> {
		// Usar Promise.all para hacer las búsquedas concurrentemente (más rápido)
		const [lockoutTimeInMinutes, maxAttempts, daysToExpire] = await Promise.all([
			this.settingsFinder.findAsNumber({
				key: AppSettingKeys.SECURITY.LOCKOUT_UNTIL_MINUTES,
				fallback: AppSettingDefaults.SECURITY.LOCKOUT_UNTIL_MINUTES
			}),
			this.settingsFinder.findAsNumber({
				key: AppSettingKeys.SECURITY.FAILED_ATTEMPTS_LIMIT,
				fallback: AppSettingDefaults.SECURITY.FAILED_ATTEMPTS_LIMIT
			}),
			this.settingsFinder.findAsNumber({
				key: AppSettingKeys.SECURITY.PASSWORD_EXPIRY_DAYS,
				fallback: AppSettingDefaults.SECURITY.PASSWORD_EXPIRY_DAYS
			})
		])
		return { lockoutTimeInMinutes, maxAttempts, daysToExpire }
	}
}
