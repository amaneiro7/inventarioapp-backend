import { User } from '../domain/entity/User'
import { UserTypeEnum } from '../domain/valueObject/UserType'
import { ADMIN_ROLE_ID } from '../../Role/domain/RoleOptions'
import { EmployeeTypesEnum } from '../../../employee/Employee/domain/valueObject/EmployeeType'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import { type JwtPayloadUser } from '../../../Auth/domain/service/GenerateToken'
import { EmployeeDoesNotExistError } from '../../../employee/Employee/domain/Errors/EmployeeDoesNotExistError'
import { AppSettingKeys } from '../../../AppSettings/domain/entity/SettingsKeys'
import { type UserDto } from '../domain/entity/User.dto'
import { type UserRepository } from '../domain/Repository/UserRepository'
import { type RoleRepository } from '../../Role/domain/repository/RoleRepository'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { type RoleId } from '../../Role/domain/valueObject/RoleId'
import { type EmployeeId } from '../../../employee/Employee/domain/valueObject/EmployeeId'
import { type SettingsFinder } from '../../../AppSettings/application/SettingsFinder'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type EventBus } from '../../../Shared/domain/event/EventBus'

interface CreateUserFromEmployeeParams {
	employeeId: Primitives<EmployeeId>
	roleId: Primitives<RoleId>
	userType?: UserTypeEnum
}

/**
 * @description Use case for creating a new user from an existing employee (or promoting a PORTAL user to STAFF).
 */
export class CreateUserFromEmployee {
	private readonly userRepository: UserRepository
	private readonly roleRepository: RoleRepository
	private readonly employeeRepository: EmployeeRepository
	private readonly settingsFinder: SettingsFinder
	private readonly eventBus?: EventBus

	constructor({
		userRepository,
		roleRepository,
		employeeRepository,
		settingsFinder,
		eventBus
	}: {
		userRepository: UserRepository
		roleRepository: RoleRepository
		employeeRepository: EmployeeRepository
		settingsFinder: SettingsFinder
		eventBus?: EventBus
	}) {
		this.userRepository = userRepository
		this.roleRepository = roleRepository
		this.employeeRepository = employeeRepository
		this.settingsFinder = settingsFinder
		this.eventBus = eventBus
	}

	async run({ payload, user }: { payload: CreateUserFromEmployeeParams; user?: JwtPayloadUser }): Promise<UserDto> {
		// 1. Validate Employee existence and active status
		const employee = await this.employeeRepository.findById(payload.employeeId)
		if (!employee) {
			throw new EmployeeDoesNotExistError({ id: payload.employeeId })
		}
		if (!employee.isStillWorking) {
			throw new InvalidArgumentError(
				`No se puede crear un usuario para el empleado inactivo '${payload.employeeId}'.`
			)
		}

		// 2. Resolve target userType without mutating employee.type
		const isGenericEmployee = employee.type === EmployeeTypesEnum.GENERIC
		const targetUserType = payload.userType ?? (isGenericEmployee ? UserTypeEnum.SYSTEM : UserTypeEnum.STAFF)

		if (user && String(user.roleId) !== String(ADMIN_ROLE_ID)) {
			if (Number(payload.roleId) === ADMIN_ROLE_ID || targetUserType === UserTypeEnum.SYSTEM) {
				throw new ForbiddenError(
					'Solo un administrador puede asignar el rol Admin o crear cuentas de tipo SYSTEM.'
				)
			}
		}

		if (isGenericEmployee && targetUserType === UserTypeEnum.PORTAL) {
			throw new InvalidArgumentError('Un empleado genérico no puede ser asignado como usuario de tipo PORTAL.')
		}
		if (!isGenericEmployee && targetUserType === UserTypeEnum.SYSTEM) {
			throw new InvalidArgumentError(
				'Solo un empleado de tipo genérico puede ser asignado como usuario de tipo SYSTEM.'
			)
		}

		// 3. Validate Role existence
		const role = await this.roleRepository.findById(payload.roleId)
		if (!role) {
			throw new InvalidArgumentError(`El rol con ID '${payload.roleId}' no existe.`)
		}

		// 4. Fetch default password hash
		const defaultHashedPassword = (
			await this.settingsFinder.run({ key: AppSettingKeys.SECURITY.DEFAULT_PASSWORD_HASH })
		).value

		// 5. Handle existing user (allow seamless PORTAL -> STAFF promotion)
		const existingUser = await this.userRepository.searchByEmployeeId(payload.employeeId)
		let userEntity: User

		if (existingUser) {
			const existingUserType = existingUser.userType ?? UserTypeEnum.STAFF
			if (existingUserType === UserTypeEnum.PORTAL && targetUserType === UserTypeEnum.STAFF) {
				userEntity = User.fromPrimitives(existingUser)
				userEntity.promoteToStaff({
					roleId: Number(payload.roleId),
					defaultHashedPassword
				})
			} else {
				throw new InvalidArgumentError(
					`Ya existe un usuario asociado al empleado con ID '${payload.employeeId}'.`
				)
			}
		} else {
			userEntity = User.createFromEmployee({
				employeeId: payload.employeeId,
				roleId: String(payload.roleId),
				password: defaultHashedPassword,
				userType: targetUserType
			})
		}

		const savedUser = await this.userRepository.save(userEntity.toPrimitives())
		await this.eventBus?.publish(userEntity.pullDomainEvents())

		return {
			id: savedUser.id,
			userName: savedUser.employee.userName,
			employeeId: savedUser.employeeId,
			roleId: savedUser.roleId,
			userType: savedUser.userType ?? userEntity.userTypeValue,
			status: savedUser.status,
			passwordChangeAt: savedUser.passwordChangeAt,
			passwordNeverExpires: savedUser.passwordNeverExpires,
			lastLoginAt: savedUser.lastLoginAt,
			lastLoginIp: savedUser.lastLoginIp,
			employee: savedUser.employee,
			role: savedUser.role
		}
	}
}
