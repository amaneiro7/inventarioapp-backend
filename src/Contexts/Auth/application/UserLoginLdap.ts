import { randomBytes } from 'node:crypto'
import { User } from '../../User/user/domain/entity/User'
import { PasswordService } from '../../User/user/domain/service/PasswordService'
import { InvalidCredentialsError } from '../domain/error/InvalidCredentialsError'
import { SettingsFinder } from '../../AppSettings/application/SettingsFinder'
import { AppSettingKeys } from '../../AppSettings/domain/entity/SettingsKeys'
import { EmployeeEmail } from '../../employee/Employee/domain/valueObject/EmployeeEmail'
import { EmployeeUserName } from '../../employee/Employee/domain/valueObject/EmployeeUsername'
import { PORTAL_ROLE_ID } from '../../User/Role/domain/RoleOptions'
import { UserStatusEnum } from '../../User/user/domain/valueObject/UserStatus'
import { UserTypeEnum } from '../../User/user/domain/valueObject/UserType'
import { AccountLockedError } from '../domain/error/AccountLockedError'
import type { EmployeeRepository } from '../../employee/Employee/domain/Repository/EmployeeRepository'
import type { EmployeeDto } from '../../employee/Employee/domain/entity/Employee.dto'
import type { Primitives } from '../../Shared/domain/value-object/Primitives'
import type { Nullable } from '../../Shared/domain/Nullable'
import type { UserRepository } from '../../User/user/domain/Repository/UserRepository'
import type { User as UserDto } from '../../User/user/domain/entity/User.dto'
import type { LastLoginIp } from '../../User/user/domain/valueObject/LastLoginIp'
import type { IActiveDirectoryService } from '../domain/repository/IActiveDirectoryService'
import type { EventBus } from '../../Shared/domain/event/EventBus'

export class UserLoginLdap {
	private readonly userRepository: UserRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly settingsFinder: SettingsFinder
	private readonly activeDirectoryService: IActiveDirectoryService
	private readonly eventBus?: EventBus

	constructor({
		userRepository,
		employeeRepository,
		settingsFinder,
		activeDirectoryService,
		eventBus
	}: {
		userRepository: UserRepository
		employeeRepository: EmployeeRepository
		settingsFinder: SettingsFinder
		activeDirectoryService: IActiveDirectoryService
		eventBus?: EventBus
	}) {
		this.userRepository = userRepository
		this.employeeRepository = employeeRepository
		this.settingsFinder = settingsFinder
		this.activeDirectoryService = activeDirectoryService
		this.eventBus = eventBus
	}

	async run({
		userNameOrEmail,
		password,
		currentIp
	}: {
		userNameOrEmail: string
		password: string
		currentIp?: Primitives<LastLoginIp>
	}): Promise<UserDto> {
		let employee: Nullable<EmployeeDto>
		const normalizedInput = userNameOrEmail.trim().toLowerCase()

		// 1. Buscar al empleado por correo o nombre de usuario
		if (normalizedInput.includes('@')) {
			const allowedDomains = await this.settingsFinder.findAsArray({
				key: AppSettingKeys.SECURITY.ALLOWED_EMAIL_DOMAINS,
				fallback: []
			})
			const employeeEmail = new EmployeeEmail(normalizedInput, allowedDomains)
			employee = await this.employeeRepository.findByEmail(employeeEmail.value)
		} else {
			const employeeUserName = new EmployeeUserName(normalizedInput)
			employee = await this.employeeRepository.findByUserName(employeeUserName.value)
		}

		// Cualquier empleado activo puede autenticarse (no restringimos a Service)
		if (!employee || !employee.isStillWorking) {
			throw new InvalidCredentialsError()
		}

		// 2. Validar credenciales contra active Directory (Mock en dev, LDAP en prod)
		const adUser = await this.activeDirectoryService.authenticate(employee.userName, password)
		if (!adUser) {
			throw new InvalidCredentialsError()
		}

		// 3. Verificar si ya tiene usuario en el sistema de inventario (para conservar su rol/permisos)
		const existingUser = await this.userRepository.searchByEmployeeId(employee.id)

		if (existingUser) {
			const userEntity = User.fromPrimitives(existingUser)

			if (
				userEntity.statusValue === UserStatusEnum.SUSPENDED ||
				userEntity.userTypeValue === UserTypeEnum.SYSTEM
			) {
				throw new InvalidCredentialsError()
			}

			userEntity.unlockIfTimeExpired()
			if (userEntity.isLocked()) {
				throw new AccountLockedError(userEntity.lockoutUntilValue)
			}

			userEntity.successLogin(currentIp)
			await this.userRepository.save(userEntity.toPrimitives())
			await this.eventBus?.publish(userEntity.pullDomainEvents())

			return {
				...existingUser,
				userType: userEntity.userTypeValue,
				status: userEntity.statusValue,
				failedAttemps: userEntity.failedAttempsValue,
				lockoutUntil: userEntity.lockoutUntilValue,
				lastLoginAt: userEntity.lastLoginAtValue,
				lastLoginIp: userEntity.lastLoginIpValue,
				passwordNeverExpires: true,
				authMethod: 'ldap'
			}
		}

		// JIT Provisioning: crear usuario PORTAL real en users en el primer login LDAP exitoso
		const randomPasswordHash = PasswordService.hash(randomBytes(32).toString('hex'))
		const portalUser = User.createPortalUser({
			employeeId: employee.id,
			roleId: String(PORTAL_ROLE_ID),
			password: randomPasswordHash
		})
		portalUser.successLogin(currentIp)

		const savedUser = await this.userRepository.save(portalUser.toPrimitives())
		await this.eventBus?.publish(portalUser.pullDomainEvents())

		return {
			...savedUser,
			userType: UserTypeEnum.PORTAL,
			passwordNeverExpires: true,
			authMethod: 'ldap'
		}
	}
}
