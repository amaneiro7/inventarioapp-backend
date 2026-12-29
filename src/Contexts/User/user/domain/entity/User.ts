import { AggregateRoot } from '../../../../Shared/domain/AggregateRoot'
import { UserId } from '../valueObject/UserId'
import { EmployeeId } from '../../../../employee/Employee/domain/valueObject/EmployeeId'
import { RoleId } from '../../../Role/domain/valueObject/RoleId'
import { PORTAL_ROLE_ID } from '../../../Role/domain/RoleOptions'
import { UserPassword } from '../valueObject/UserPassword'
import { PasswordService } from '../service/PasswordService'
import { UserStatus, UserStatusEnum } from '../valueObject/UserStatus'
import { UserType, UserTypeEnum } from '../valueObject/UserType'
import { PasswordChangeAt } from '../valueObject/PasswordChangeAt'
import { PasswordNeverExpires } from '../valueObject/PasswordNeverExpires'
import { LastLoginIp } from '../valueObject/LastLoginIp'
import { LastLoginAt } from '../valueObject/LastLoginAt'
import { FailedAttemps } from '../valueObject/FailedAttemps'
import { LockoutUntil } from '../valueObject/LockoutUntil'
import { PasswordHistory } from '../valueObject/PasswordHistory'
import { RepeatedPasswordError } from '../Errors/RepeatedPasswordError'
import { UserCreatedDomainEvent } from '../event/UserCreatedDomainEvent'
import { UserPasswordChangedDomainEvent } from '../event/UserPasswordChangedDomainEvent'
import { UserAccountLockedDomainEvent } from '../event/UserAccountLockedDomainEvent'
import { UserAccountReactivatedDomainEvent } from '../event/UserAccountReactivatedDomainEvent'
import { UserLoggedInDomainEvent } from '../event/UserLoggedInDomainEvent'
import { UserRoleUpdatedDomainEvent } from '../event/UserRoleUpdatedDomainEvent'
import { UserAccountSuspendedDomainEvent } from '../event/UserAccountSuspendedDomainEvent'
import { UserAccountUnlockedDomainEvent } from '../event/UserAccountUnlockedDomainEvent'
import { UserLoginFailedDomainEvent } from '../event/UserLoginFailedDomainEvent'
import { type UserAuth, type UserParams, type UserPrimitives } from './User.dto'
import { type Primitives } from '../../../../Shared/domain/value-object/Primitives'

export class User extends AggregateRoot {
	constructor(
		private readonly id: UserId,
		private readonly employeeId: EmployeeId,
		private roleId: RoleId,
		private password: UserPassword,
		private status: UserStatus,
		private passwordChangeAt: PasswordChangeAt,
		private passwordNeverExpires: PasswordNeverExpires,
		private lastLoginAt: LastLoginAt,
		private lastLoginIp: LastLoginIp,
		private failedAttemps: FailedAttemps,
		private lockoutUntil: LockoutUntil,
		private passwordHistory: PasswordHistory,
		private userType: UserType = new UserType(UserTypeEnum.STAFF)
	) {
		super()
	}

	static fromPrimitives(plainData: UserAuth): User {
		return new User(
			new UserId(plainData.id),
			new EmployeeId(plainData.employeeId),
			new RoleId(Number(plainData.roleId)),
			UserPassword.fromPrimitives(plainData.password),
			new UserStatus(plainData.status),
			new PasswordChangeAt(plainData.passwordChangeAt),
			new PasswordNeverExpires(plainData.passwordNeverExpires),
			new LastLoginAt(plainData.lastLoginAt),
			new LastLoginIp(plainData.lastLoginIp),
			new FailedAttemps(plainData.failedAttemps),
			new LockoutUntil(plainData.lockoutUntil),
			new PasswordHistory(plainData.passwordHistory ?? []),
			new UserType(plainData.userType ?? UserTypeEnum.STAFF)
		)
	}

	static createFromEmployee(params: Pick<UserParams, 'employeeId' | 'roleId' | 'password' | 'userType'>): User {
		const id = UserId.random().value
		const { employeeId, roleId, password: hashedPassword, userType = UserTypeEnum.STAFF } = params

		const user = new User(
			new UserId(id),
			new EmployeeId(employeeId),
			new RoleId(Number(roleId)),
			UserPassword.fromPrimitives(hashedPassword),
			new UserStatus(UserStatusEnum.ACTIVE),
			new PasswordChangeAt(null), // Para que solicite cambio de contraseña
			new PasswordNeverExpires(false),
			new LastLoginAt(null),
			new LastLoginIp(null),
			new FailedAttemps(0),
			new LockoutUntil(null),
			new PasswordHistory([hashedPassword]),
			new UserType(userType)
		)

		user.record(
			new UserCreatedDomainEvent({
				aggregateId: user.idValue,
				employeeId: user.employeeValue,
				roleId: user.roleValue,
				status: user.statusValue
			})
		)

		return user
	}

	static createPortalUser({
		employeeId,
		roleId = String(PORTAL_ROLE_ID),
		password
	}: {
		employeeId: string
		roleId?: string
		password: string
	}): User {
		const id = UserId.random().value
		const user = new User(
			new UserId(id),
			new EmployeeId(employeeId),
			new RoleId(Number(roleId)),
			UserPassword.fromPrimitives(password),
			new UserStatus(UserStatusEnum.ACTIVE),
			new PasswordChangeAt(new Date()),
			new PasswordNeverExpires(true),
			new LastLoginAt(null),
			new LastLoginIp(null),
			new FailedAttemps(0),
			new LockoutUntil(null),
			new PasswordHistory([]),
			new UserType(UserTypeEnum.PORTAL)
		)

		user.record(
			new UserCreatedDomainEvent({
				aggregateId: user.idValue,
				employeeId: user.employeeValue,
				roleId: user.roleValue,
				status: user.statusValue
			})
		)

		return user
	}

	// static isSuperAdmin({ roleId }: { roleId: Primitives<RoleId> }): boolean {
	// 	const parseToStringRole = String(roleId)
	// 	const acceptedAdminRoles = [RoleId.Options.ADMIN, RoleId.Options.COORD]
	// 	return acceptedAdminRoles.includes(parseToStringRole)
	// }

	isLocked(): boolean {
		if (this.statusValue === UserStatusEnum.SUSPENDED) {
			return true
		}
		if (this.statusValue === UserStatusEnum.LOCKED) {
			return this.lockoutUntilValue !== null && this.lockoutUntilValue > new Date()
		}
		return false
	}

	successLogin(ipAddress?: Primitives<LastLoginIp>): void {
		this.failedAttemps = new FailedAttemps(0)
		this.lockoutUntil = new LockoutUntil(null)
		this.status = new UserStatus(UserStatusEnum.ACTIVE)
		this.lastLoginAt = new LastLoginAt(new Date())
		this.lastLoginIp = new LastLoginIp(ipAddress ?? null)

		this.record(
			new UserLoggedInDomainEvent({
				aggregateId: this.idValue,
				ipAddress: this.lastLoginIpValue,
				occurredOn: new Date()
			})
		)
	}

	increaseFailedAttepns({
		lockoutTimeInMinutes,
		maxAttempts
	}: {
		lockoutTimeInMinutes: number
		maxAttempts: number
	}): void {
		this.failedAttemps = new FailedAttemps(this.failedAttemps.value + 1)
		this.record(
			new UserLoginFailedDomainEvent({
				aggregateId: this.idValue,
				failedAttempts: this.failedAttemps.value,
				occurredOn: new Date()
			})
		)
		if (this.failedAttemps.value >= maxAttempts) {
			this.lockAccount({ lockoutTimeInMinutes })
		}
	}

	/**
	 * @description Implementa la política de no reutilización de contraseñas.
	 * @param password La nueva contraseña en texto plano (antes de hashear).
	 * @throws {RepeatedPasswordError} si la nueva contraseña ha sido usada recientemente.
	 */
	async updatePassword(password: string): Promise<void> {
		// 1. Validar formato antes de ejecutar comparaciones/hash con bcrypt
		UserPassword.validate(password)

		// 2. Verificar contraseña actual (incluye clave genérica tras reactivación/reseteo) e historial
		const matchesCurrentPassword = PasswordService.compare(password, this.passwordValue)
		if (matchesCurrentPassword || (await this.passwordHistory.exists(password))) {
			throw new RepeatedPasswordError()
		}

		// 3. Hashear y actualizar propiedades
		const newPasswordVO = UserPassword.create(password)
		const newHashedPassword = newPasswordVO.value as string
		this.password = newPasswordVO
		this.passwordChangeAt = new PasswordChangeAt(new Date())

		// 4. Actualizar Historial con el nuevo hash
		this.passwordHistory = this.passwordHistory.add(newHashedPassword)

		this.record(
			new UserPasswordChangedDomainEvent({
				aggregateId: this.idValue,
				occurredOn: new Date()
			})
		)
	}

	/**
	 * @description Restablece la contraseña del usuario utilizando un hash preexistente.
	 * NOTA: No actualiza el historial ni la fecha de cambio para no afectar las políticas de expiración/reutilización.
	 * @param {string} hashedPassword - La contraseña ya hasheada.
	 */
	resetPasswordFromHash(hashedPassword: string): void {
		this.password = UserPassword.fromPrimitives(hashedPassword)
		this.passwordChangeAt = new PasswordChangeAt(null)
		this.record(
			new UserPasswordChangedDomainEvent({
				aggregateId: this.idValue,
				occurredOn: new Date()
			})
		)
	}
	desactivateAccount(): void {
		this.status = new UserStatus(UserStatusEnum.SUSPENDED)
		this.record(
			new UserAccountSuspendedDomainEvent({
				aggregateId: this.idValue,
				occurredOn: new Date()
			})
		)
	}
	reactivateAccount(): void {
		this.status = new UserStatus(UserStatusEnum.ACTIVE)
		this.failedAttemps = new FailedAttemps(0)
		this.lockoutUntil = new LockoutUntil(null)
		this.record(
			new UserAccountReactivatedDomainEvent({
				aggregateId: this.idValue,
				occurredOn: new Date()
			})
		)
	}

	private lockAccount({ lockoutTimeInMinutes }: { lockoutTimeInMinutes: number }): void {
		this.status = new UserStatus(UserStatusEnum.LOCKED)
		this.lockoutUntil = new LockoutUntil(new Date(Date.now() + lockoutTimeInMinutes * 60 * 1000))
		this.record(
			new UserAccountLockedDomainEvent({
				aggregateId: this.idValue,
				lockoutUntil: this.lockoutUntilValue,
				occurredOn: new Date()
			})
		)
	}

	// Nuevo método para manejar el desbloqueo automático
	unlockIfTimeExpired(): boolean {
		// 1. Solo aplica a usuarios con estado LOCKED cuyo tiempo de bloqueo haya expirado
		if (
			this.statusValue !== UserStatusEnum.LOCKED ||
			!this.lockoutUntilValue ||
			this.lockoutUntilValue > new Date()
		) {
			return false
		}

		// Ejecutar la acción de desbloqueo
		this.unlockAccount()
		return true
	}

	unlockAccount(): void {
		this.status = new UserStatus(UserStatusEnum.ACTIVE)
		this.failedAttemps = new FailedAttemps(0)
		this.lockoutUntil = new LockoutUntil(null)
		this.record(
			new UserAccountUnlockedDomainEvent({
				aggregateId: this.idValue,
				occurredOn: new Date()
			})
		)
	}

	/**
	 * @description Verifica si la contraseña del usuario ha expirado según la política de días.
	 * @param daysToExpire Número de días antes de que la contraseña expire.
	 * @returns True si ha expirado, False si no.
	 */
	isPasswordExpired(daysToExpire: number): boolean {
		// 1. Regla de Excepción: La contraseña está marcada para no expirar.
		if (this.passwordNeverExpiresValue) {
			return false
		}

		// --- Preparación de Fechas Base ---
		// 2. Obtener la fecha del último cambio (es la base para el cálculo).
		const lastChange = this.passwordChangeAtValue
		if (!lastChange) {
			// Si no hay fecha de último cambio, se asume que debe cambiarla.
			return true
		}

		// 3. Crear la fecha de expiración, ajustada al inicio del día (medianoche 00:00:00).
		// Esto previene que la expiración dependa de la hora exacta del cambio.
		const expirationDate = new Date(lastChange)
		expirationDate.setHours(0, 0, 0, 0) // Ajusta la hora a medianoche (inicio del día)
		// 4. Sumar los días que la política permite (provenientes de Settings).
		// La expiración ocurrirá al inicio del día D+daysToExpire.
		expirationDate.setDate(expirationDate.getDate() + daysToExpire)
		// 5. Ajustar la fecha actual a la medianoche (00:00:00) para una comparación por días.
		const today = new Date()
		today.setHours(0, 0, 0, 0)
		// 6. Si la fecha de expiración es menor o igual a la fecha actual (medianoche), ha expirado.
		// Usamos '<=' para incluir el día de expiración completo en el cálculo.
		return expirationDate <= today
	}

	/**
	 * @description Determina si el usuario está obligado a cambiar su contraseña.
	 * (Usado típicamente en el proceso de login).
	 */
	mustChangePassword(daysToExpire: number): boolean {
		// 1. Primera condición: Si passwordChangeAt es NULL (típico después de un reseteo o creación de cuenta).
		if (!this.passwordChangeAtValue) {
			return true
		}

		// 2. Segunda condición: Si la política de expiración lo exige.
		return this.isPasswordExpired(daysToExpire)
	}

	updateRole(roleId: Primitives<RoleId>): void {
		this.roleId = new RoleId(roleId)
		this.record(
			new UserRoleUpdatedDomainEvent({
				aggregateId: this.idValue,
				roleId: Number(roleId),
				occurredOn: new Date()
			})
		)
	}

	updateUserType(userType: Primitives<UserType>): void {
		this.userType = new UserType(userType)
	}

	promoteToStaff({
		roleId,
		defaultHashedPassword
	}: {
		roleId: Primitives<RoleId>
		defaultHashedPassword: string
	}): void {
		this.userType = new UserType(UserTypeEnum.STAFF)
		this.passwordNeverExpires = new PasswordNeverExpires(false)
		this.updateRole(roleId)
		this.resetPasswordFromHash(defaultHashedPassword)
		this.passwordHistory = new PasswordHistory([defaultHashedPassword])
	}

	toPrimitives(): UserPrimitives {
		return {
			id: this.idValue,
			employeeId: this.employeeValue,
			roleId: String(this.roleValue),
			userType: this.userTypeValue,
			password: this.passwordValue,
			status: this.statusValue,
			passwordChangeAt: this.passwordChangeAtValue,
			passwordNeverExpires: this.passwordNeverExpiresValue,
			lastLoginAt: this.lastLoginAtValue,
			lastLoginIp: this.lastLoginIpValue,
			failedAttemps: this.failedAttempsValue,
			lockoutUntil: this.lockoutUntilValue,
			passwordHistory: this.passwordHistoryValue
		}
	}

	get userTypeValue(): Primitives<UserType> {
		return this.userType.value
	}

	get idValue(): Primitives<UserId> {
		return this.id.value
	}
	get employeeValue(): Primitives<EmployeeId> {
		return this.employeeId.value
	}
	get roleValue(): Primitives<RoleId> {
		return this.roleId.value
	}
	get passwordValue(): Primitives<UserPassword> {
		return this.password.value
	}
	get statusValue(): Primitives<UserStatus> {
		return this.status.value
	}
	get passwordChangeAtValue(): Primitives<PasswordChangeAt> {
		return this.passwordChangeAt.value
	}
	get passwordNeverExpiresValue(): Primitives<PasswordNeverExpires> {
		return this.passwordNeverExpires.value
	}
	get lastLoginAtValue(): Primitives<LastLoginAt> {
		return this.lastLoginAt.value
	}
	get lastLoginIpValue(): Primitives<LastLoginIp> {
		return this.lastLoginIp.value
	}
	get failedAttempsValue(): Primitives<FailedAttemps> {
		return this.failedAttemps.value
	}
	get lockoutUntilValue(): Primitives<LockoutUntil> {
		return this.lockoutUntil.value
	}
	get passwordHistoryValue(): Primitives<PasswordHistory> {
		return this.passwordHistory.value
	}
}
