import { User } from '../domain/entity/User'
import { Employee } from '../../../employee/Employee/domain/entity/Employee'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { EmployeeDoesNotExistError } from '../../../employee/Employee/domain/Errors/EmployeeDoesNotExistError'
import { AppSettingKeys } from '../../../AppSettings/domain/entity/SettingsKeys'
import { type UserDto } from '../domain/entity/User.dto'
import { type UserRepository } from '../domain/Repository/UserRepository'
import { type RoleRepository } from '../../Role/domain/repository/RoleRepository'
import { type EmployeeRepository } from '../../../employee/Employee/domain/Repository/EmployeeRepository'
import { type RoleId } from '../../Role/domain/valueObject/RoleId'
import { type EmployeeId } from '../../../employee/Employee/domain/valueObject/EmployeeId'
import { type SettingsFinder } from '../../../AppSettings/application/SettingsFinder'
import { sequelize } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { type Primitives } from '../../../Shared/domain/value-object/Primitives'
import { type EventBus } from '../../../Shared/domain/event/EventBus'

interface CreateUserFromEmployeeParams {
	employeeId: Primitives<EmployeeId>
	roleId: Primitives<RoleId>
}

/**
 * @description Use case for creating a new user from an existing employee.
 */
export class CreateUserFromEmployee {
	private readonly userRepository: UserRepository
	private readonly roleRepository: RoleRepository
	private readonly employeeRepository: EmployeeRepository // Add EmployeeRepository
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

	/**
	 * @description Executes the user creation from employee process.
	 * @param {{ payload: CreateUserFromEmployeeParams; user?: JwtPayloadUser }} data The data for creating the user.
	 * @returns {Promise<void>} A promise that resolves when the user is successfully created.
	 * @throws {InvalidArgumentError} If the calling user does not have super admin privileges.
	 * @throws {InvalidArgumentError} If a user with the provided employeeId already exists.
	 * @throws {InvalidArgumentError} If the provided role ID does not exist.
	 * @throws {EmployeeDoesNotExistError} If the provided employee ID does not exist.
	 */
	async run({ payload }: { payload: CreateUserFromEmployeeParams }): Promise<UserDto> {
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

		// 2. Ensure no User already exists for this employee
		const existingUser = await this.userRepository.searchByEmployeeId(payload.employeeId)
		if (existingUser) {
			throw new InvalidArgumentError(`Ya existe un usuario asociado al empleado con ID '${payload.employeeId}'.`)
		}

		// 3. Validate Role existence
		const role = await this.roleRepository.findById(payload.roleId)
		if (!role) {
			throw new InvalidArgumentError(`El rol con ID '${payload.roleId}' no existe.`) // Or a specific RoleDoesNotExistError
		}

		// 4. Fetch default password hash before opening transaction
		const defaultHashedPassword = (
			await this.settingsFinder.run({ key: AppSettingKeys.SECURITY.DEFAULT_PASSWORD_HASH })
		).value

		const employeeEntity = Employee.fromPrimitives(employee)
		employeeEntity.markAsServiceUser()
		const userEntity = User.createFromEmployee({
			employeeId: payload.employeeId,
			roleId: String(payload.roleId),
			password: defaultHashedPassword
		})

		// 5. Persist employee type update and new user atomically
		const savedUser = await sequelize.transaction(async transaction => {
			await this.employeeRepository.save(employeeEntity.toPrimitives(), transaction)
			return this.userRepository.save(userEntity.toPrimitives(), transaction)
		})

		await this.eventBus?.publish([...employeeEntity.pullDomainEvents(), ...userEntity.pullDomainEvents()])

		return {
			id: savedUser.id,
			userName: savedUser.employee.userName,
			employeeId: savedUser.employeeId,
			roleId: savedUser.roleId,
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
