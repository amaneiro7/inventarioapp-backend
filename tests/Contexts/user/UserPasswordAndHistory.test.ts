import { randomUUID } from 'node:crypto'
import { User } from '../../../src/Contexts/User/user/domain/entity/User'
import { UserPassword } from '../../../src/Contexts/User/user/domain/valueObject/UserPassword'
import { PasswordHistory } from '../../../src/Contexts/User/user/domain/valueObject/PasswordHistory'
import { PasswordService } from '../../../src/Contexts/User/user/domain/service/PasswordService'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import { RepeatedPasswordError } from '../../../src/Contexts/User/user/domain/Errors/RepeatedPasswordError'
import { UserDoesNotExistError } from '../../../src/Contexts/User/user/domain/Errors/UserDoesNotExistError'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { InvalidCredentialsError } from '../../../src/Contexts/Auth/domain/error/InvalidCredentialsError'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { type TokenDenylistService } from '../../../src/Contexts/Auth/domain/service/TokenDenylistService'
import { UserChangePassword } from '../../../src/Contexts/User/user/application/UserChangePassword'
import { UserForceChangePassword } from '../../../src/Contexts/User/user/application/UserForceChangePassword'
import { UserDisabledAccount } from '../../../src/Contexts/User/user/application/UserDisabledAccount'
import { UserReactivateAccount } from '../../../src/Contexts/User/user/application/UserReactivateAccount'
import { EmployeeTypesEnum } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { type UserRepository } from '../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'
import { type UserAuth, type UserPrimitives } from '../../../src/Contexts/User/user/domain/entity/User.dto'

describe('UserPassword, PasswordHistory & Password Change Flows', () => {
	const userId = randomUUID()
	const employeeId = randomUUID()

	const buildStoredUser = (overrides: Partial<UserAuth> = {}): UserAuth => ({
		id: userId,
		employeeId,
		roleId: '2',
		userType: UserTypeEnum.STAFF,
		password: PasswordService.hash('InitialPass1!'),
		status: UserStatusEnum.ACTIVE,
		passwordChangeAt: new Date(),
		passwordNeverExpires: false,
		lastLoginAt: null,
		lastLoginIp: null,
		failedAttemps: 0,
		lockoutUntil: null,
		passwordHistory: [],
		...overrides
	})

	const buildEmployee = (overrides: Record<string, unknown> = {}) => ({
		id: employeeId,
		name: 'Carlos',
		lastName: 'Perez',
		userName: 'cperez',
		email: 'cperez@example.com',
		type: EmployeeTypesEnum.REGULAR,
		isStillWorking: true,
		employeeCode: 2020,
		nationality: 'V',
		cedula: 18123456,
		locationId: null,
		unidadId: null,
		cargoId: null,
		extension: [],
		phone: [],
		version: 0,
		...overrides
	})

	describe('UserPassword & PasswordHistory Value Objects', () => {
		it('rejects weak passwords on validate/create', () => {
			expect(() => UserPassword.validate('short1A!')).not.toThrow()
			expect(() => UserPassword.validate('abc')).toThrow(InvalidArgumentError)
			expect(() => UserPassword.validate('nouppercase1!')).toThrow(InvalidArgumentError)
			expect(() => UserPassword.validate('NOLOWERCASE1!')).toThrow(InvalidArgumentError)
			expect(() => UserPassword.validate('NoNumberPass!')).toThrow(InvalidArgumentError)
			expect(() => UserPassword.validate('NoSpecial123')).toThrow(InvalidArgumentError)
		})

		it('detects existing passwords in PasswordHistory and enforces MAX_HISTORY_SIZE', async () => {
			const passwords = ['PassOne1!', 'PassTwo2!', 'PassThree3!', 'PassFour4!', 'PassFive5!', 'PassSix6!']
			let history = new PasswordHistory([])
			for (const pwd of passwords) {
				history = history.add(PasswordService.hash(pwd))
			}

			expect(history.value).toHaveLength(PasswordHistory.MAX_HISTORY_SIZE)
			// Oldest password was evicted
			expect(await history.exists('PassOne1!')).toBe(false)
			// Recent passwords are still blocked
			expect(await history.exists('PassTwo2!')).toBe(true)
			expect(await history.exists('PassSix6!')).toBe(true)
			expect(await history.exists('BrandNew9!')).toBe(false)
		})
	})

	describe('User.updatePassword & User.isPasswordExpired', () => {
		it('rejects reusing the current password even when passwordHistory is empty', async () => {
			const currentHash = PasswordService.hash('GenericPass1!')
			const user = User.fromPrimitives(
				buildStoredUser({
					password: currentHash,
					passwordChangeAt: null,
					passwordHistory: []
				})
			)

			await expect(user.updatePassword('GenericPass1!')).rejects.toThrow(RepeatedPasswordError)
			expect(user.passwordChangeAtValue).toBeNull()
			expect(user.passwordValue).toBe(currentHash)
		})

		it('rejects reusing a password stored in passwordHistory', async () => {
			const oldHash = PasswordService.hash('OldSecret1!')
			const user = User.fromPrimitives(
				buildStoredUser({
					password: PasswordService.hash('DefaultTemp1!'),
					passwordChangeAt: null,
					passwordHistory: [oldHash]
				})
			)

			await expect(user.updatePassword('OldSecret1!')).rejects.toThrow(RepeatedPasswordError)
			expect(user.passwordChangeAtValue).toBeNull()
		})

		it('handles passwordNeverExpires and null passwordChangeAt correctly', () => {
			const neverExpires = User.fromPrimitives(
				buildStoredUser({ passwordNeverExpires: true, passwordChangeAt: null })
			)
			expect(neverExpires.isPasswordExpired(90)).toBe(false)
			// mustChangePassword still forces change when passwordChangeAt is null
			expect(neverExpires.mustChangePassword(90)).toBe(true)

			const oldChange = new Date()
			oldChange.setDate(oldChange.getDate() - 91)
			const expired = User.fromPrimitives(buildStoredUser({ passwordChangeAt: oldChange }))
			expect(expired.isPasswordExpired(90)).toBe(true)
			expect(expired.mustChangePassword(90)).toBe(true)

			const fresh = User.fromPrimitives(buildStoredUser({ passwordChangeAt: new Date() }))
			expect(fresh.isPasswordExpired(90)).toBe(false)
			expect(fresh.mustChangePassword(90)).toBe(false)

			// Static helper matches instance method across midnight day boundaries
			const changedMorning = new Date('2026-01-01T08:00:00')
			const changedNight = new Date('2026-01-01T23:59:59')
			const day89 = new Date('2026-03-31T23:00:00')
			const day90 = new Date('2026-04-01T00:01:00')

			expect(
				User.isPasswordExpiredAt({
					passwordChangeAt: changedMorning,
					passwordNeverExpires: false,
					daysToExpire: 90,
					referenceDate: day89
				})
			).toBe(false)
			expect(
				User.isPasswordExpiredAt({
					passwordChangeAt: changedNight,
					passwordNeverExpires: false,
					daysToExpire: 90,
					referenceDate: day90
				})
			).toBe(true)
			expect(
				User.isPasswordExpiredAt({
					passwordChangeAt: null,
					passwordNeverExpires: true,
					daysToExpire: 90
				})
			).toBe(false)
			expect(
				User.isPasswordExpiredAt({
					passwordChangeAt: null,
					passwordNeverExpires: false,
					daysToExpire: 90
				})
			).toBe(true)
		})
	})

	describe('UserChangePassword edge cases', () => {
		let userRepository: jest.Mocked<UserRepository>
		let eventBus: jest.Mocked<EventBus>
		let useCase: UserChangePassword
		const payload = { sub: userId, employeeId, roleId: '2' } as JwtPayloadUser

		beforeEach(() => {
			userRepository = {
				findById: jest.fn(),
				save: jest.fn().mockResolvedValue(undefined)
			} as unknown as jest.Mocked<UserRepository>
			eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>
			useCase = new UserChangePassword({ userRepository, eventBus })
		})

		it('throws InvalidArgumentError when payload.sub is missing or invalid UUID', async () => {
			await expect(
				useCase.run({
					payload: { ...payload, sub: '' },
					password: 'x',
					newPassword: 'NewPassword1!',
					reTypePassword: 'NewPassword1!'
				})
			).rejects.toThrow(InvalidArgumentError)

			await expect(
				useCase.run({
					payload: { ...payload, sub: 'not-a-uuid' },
					password: 'x',
					newPassword: 'NewPassword1!',
					reTypePassword: 'NewPassword1!'
				})
			).rejects.toThrow(InvalidArgumentError)
		})

		it('throws UserDoesNotExistError when user is not found', async () => {
			userRepository.findById.mockResolvedValueOnce(null)
			await expect(
				useCase.run({
					payload,
					password: 'InitialPass1!',
					newPassword: 'NewPassword1!',
					reTypePassword: 'NewPassword1!'
				})
			).rejects.toThrow(UserDoesNotExistError)
		})

		it('throws InvalidArgumentError when newPassword and reTypePassword do not match', async () => {
			userRepository.findById.mockResolvedValueOnce(buildStoredUser() as never)
			await expect(
				useCase.run({
					payload,
					password: 'InitialPass1!',
					newPassword: 'NewPassword1!',
					reTypePassword: 'DifferentPassword1!'
				})
			).rejects.toThrow(InvalidArgumentError)
			expect(userRepository.save).not.toHaveBeenCalled()
		})

		it('throws InvalidCredentialsError when current password is wrong', async () => {
			userRepository.findById.mockResolvedValueOnce(buildStoredUser() as never)
			await expect(
				useCase.run({
					payload,
					password: 'WrongPassword1!',
					newPassword: 'NewPassword1!',
					reTypePassword: 'NewPassword1!'
				})
			).rejects.toThrow(InvalidCredentialsError)
			expect(userRepository.save).not.toHaveBeenCalled()
		})

		it('throws RepeatedPasswordError when reusing current password or history password', async () => {
			const oldHash = PasswordService.hash('PreviousPass1!')
			userRepository.findById.mockResolvedValueOnce(
				buildStoredUser({
					password: PasswordService.hash('InitialPass1!'),
					passwordHistory: [oldHash]
				}) as never
			)
			await expect(
				useCase.run({
					payload,
					password: 'InitialPass1!',
					newPassword: 'PreviousPass1!',
					reTypePassword: 'PreviousPass1!'
				})
			).rejects.toThrow(RepeatedPasswordError)

			userRepository.findById.mockResolvedValueOnce(
				buildStoredUser({ password: PasswordService.hash('InitialPass1!'), passwordHistory: [] }) as never
			)
			await expect(
				useCase.run({
					payload,
					password: 'InitialPass1!',
					newPassword: 'InitialPass1!',
					reTypePassword: 'InitialPass1!'
				})
			).rejects.toThrow(RepeatedPasswordError)
			expect(userRepository.save).not.toHaveBeenCalled()
		})
	})

	describe('UserForceChangePassword edge cases', () => {
		let userRepository: jest.Mocked<UserRepository>
		let eventBus: jest.Mocked<EventBus>
		let tokenDenylistService: jest.Mocked<TokenDenylistService>
		let useCase: UserForceChangePassword
		const actor = { sub: userId, employeeId, roleId: '2', purpose: 'change-password' } as JwtPayloadUser

		beforeEach(() => {
			userRepository = {
				findById: jest.fn(),
				save: jest.fn().mockResolvedValue(undefined)
			} as unknown as jest.Mocked<UserRepository>
			eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>
			tokenDenylistService = {
				addToDenylist: jest.fn().mockResolvedValue(undefined),
				isDenylisted: jest.fn().mockResolvedValue(false),
				revokeUserSessions: jest.fn().mockResolvedValue(undefined),
				isUserSessionRevoked: jest.fn().mockResolvedValue(false)
			} as unknown as jest.Mocked<TokenDenylistService>
			useCase = new UserForceChangePassword({ userRepository, eventBus, tokenDenylistService })
		})

		it('rejects mismatched confirmation passwords', async () => {
			await expect(
				useCase.run({ user: actor, newPassword: 'NewPassword1!', reTypePassword: 'OtherPassword1!' })
			).rejects.toThrow(InvalidArgumentError)
			expect(userRepository.findById).not.toHaveBeenCalled()
		})

		it('throws UserDoesNotExistError when user is not found', async () => {
			userRepository.findById.mockResolvedValueOnce(null)
			await expect(
				useCase.run({ user: actor, newPassword: 'NewPassword1!', reTypePassword: 'NewPassword1!' })
			).rejects.toThrow(UserDoesNotExistError)
		})

		it('rejects weak password without saving', async () => {
			userRepository.findById.mockResolvedValueOnce(buildStoredUser({ passwordChangeAt: null }) as never)
			await expect(useCase.run({ user: actor, newPassword: 'weak', reTypePassword: 'weak' })).rejects.toThrow(
				InvalidArgumentError
			)
			expect(userRepository.save).not.toHaveBeenCalled()
		})

		it('updates password, sets passwordChangeAt, appends history, and publishes event', async () => {
			const stored = buildStoredUser({ passwordChangeAt: null, passwordHistory: [] })
			userRepository.findById.mockResolvedValueOnce(stored as never)

			await useCase.run({ user: actor, newPassword: 'BrandNewPass1!', reTypePassword: 'BrandNewPass1!' })

			expect(userRepository.save).toHaveBeenCalledTimes(1)
			const saved = userRepository.save.mock.calls[0][0]
			expect(PasswordService.compare('BrandNewPass1!', saved.password)).toBe(true)
			expect(saved.passwordChangeAt).toBeInstanceOf(Date)
			expect(saved.passwordHistory).toHaveLength(1)
			expect(PasswordService.compare('BrandNewPass1!', saved.passwordHistory[0])).toBe(true)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
			expect(tokenDenylistService.addToDenylist).not.toHaveBeenCalled()
			expect(tokenDenylistService.revokeUserSessions).toHaveBeenCalledWith(userId)
		})

		it('rejects SUSPENDED and LOCKED accounts with ForbiddenError without saving', async () => {
			userRepository.findById.mockResolvedValueOnce(
				buildStoredUser({ status: UserStatusEnum.SUSPENDED, passwordChangeAt: null }) as never
			)
			await expect(
				useCase.run({ user: actor, newPassword: 'BrandNewPass1!', reTypePassword: 'BrandNewPass1!' })
			).rejects.toThrow(ForbiddenError)

			userRepository.findById.mockResolvedValueOnce(
				buildStoredUser({ status: UserStatusEnum.LOCKED, passwordChangeAt: null }) as never
			)
			await expect(
				useCase.run({ user: actor, newPassword: 'BrandNewPass1!', reTypePassword: 'BrandNewPass1!' })
			).rejects.toThrow(ForbiddenError)
			expect(userRepository.save).not.toHaveBeenCalled()
		})

		it('revokes temporary bearer token via TokenDenylistService with remaining TTL', async () => {
			const stored = buildStoredUser({ passwordChangeAt: null, passwordHistory: [] })
			userRepository.findById.mockResolvedValueOnce(stored as never)
			const exp = Math.floor(Date.now() / 1000) + 300

			await useCase.run({
				user: { ...actor, exp },
				newPassword: 'BrandNewPass1!',
				reTypePassword: 'BrandNewPass1!',
				rawToken: 'temp-jwt-token-xyz'
			})

			expect(tokenDenylistService.addToDenylist).toHaveBeenCalledWith('temp-jwt-token-xyz', expect.any(Number))
			expect(tokenDenylistService.revokeUserSessions).toHaveBeenCalledWith(userId)
			const ttl = tokenDenylistService.addToDenylist.mock.calls[0][1]
			expect(ttl).toBeGreaterThan(0)
			expect(ttl).toBeLessThanOrEqual(300)
		})
	})

	describe('End-to-end lifecycle: disable -> reactivate -> force change password', () => {
		it('resets lockout/attempts, blocks reusing generic or previous password, and persists the new password cleanly', async () => {
			const defaultPlain = 'DefaultGeneric1!'
			const defaultHash = PasswordService.hash(defaultPlain)
			const oldPlain = 'OldPersonalPass1!'
			const oldHash = PasswordService.hash(oldPlain)
			const newPlain = 'FreshSecurePass9!'

			let dbRecord: UserPrimitives = buildStoredUser({
				password: oldHash,
				passwordHistory: [oldHash],
				failedAttemps: 3,
				lockoutUntil: new Date(Date.now() + 60_000)
			})

			const userRepository = {
				findById: jest.fn().mockImplementation(async () => ({
					...dbRecord,
					employee: buildEmployee(),
					role: { id: 2, name: 'Estandar' }
				})),
				save: jest.fn().mockImplementation(async (payload: UserPrimitives) => {
					dbRecord = { ...payload }
					return { ...dbRecord, employee: buildEmployee(), role: { id: 2, name: 'Estandar' } }
				})
			} as unknown as jest.Mocked<UserRepository>
			const employeeRepository = {
				findById: jest.fn().mockResolvedValue(buildEmployee())
			} as unknown as jest.Mocked<EmployeeRepository>
			const settingsFinder = {
				run: jest.fn().mockResolvedValue({ value: defaultHash })
			} as unknown as jest.Mocked<SettingsFinder>
			const eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>

			const disabler = new UserDisabledAccount({ userRepository, eventBus })
			const reactivator = new UserReactivateAccount({
				userRepository,
				employeeRepository,
				settingsFinder,
				eventBus
			})
			const forceChanger = new UserForceChangePassword({ userRepository, eventBus })
			const actor = { sub: userId, employeeId, roleId: '2', purpose: 'change-password' } as JwtPayloadUser

			// 1. Disable user
			await disabler.run({ id: userId })
			expect(dbRecord.status).toBe(UserStatusEnum.SUSPENDED)

			// 2. Reactivate user (resets to defaultHash, clears passwordChangeAt, failedAttemps & lockoutUntil)
			await reactivator.run({ id: userId })
			expect(dbRecord.status).toBe(UserStatusEnum.ACTIVE)
			expect(dbRecord.failedAttemps).toBe(0)
			expect(dbRecord.lockoutUntil).toBeNull()
			expect(dbRecord.passwordChangeAt).toBeNull()
			expect(PasswordService.compare(defaultPlain, dbRecord.password)).toBe(true)

			// 3. Reusing the generic/default password is now REJECTED (was previously accepted with 200 OK!)
			await expect(
				forceChanger.run({ user: actor, newPassword: defaultPlain, reTypePassword: defaultPlain })
			).rejects.toThrow(RepeatedPasswordError)
			expect(dbRecord.passwordChangeAt).toBeNull()

			// 4. Reusing the previous personal password in history is REJECTED
			await expect(
				forceChanger.run({ user: actor, newPassword: oldPlain, reTypePassword: oldPlain })
			).rejects.toThrow(RepeatedPasswordError)
			expect(dbRecord.passwordChangeAt).toBeNull()

			// 5. Setting a genuinely new password SUCCEEDS and replaces the generic password
			await forceChanger.run({ user: actor, newPassword: newPlain, reTypePassword: newPlain })
			expect(PasswordService.compare(newPlain, dbRecord.password)).toBe(true)
			expect(PasswordService.compare(defaultPlain, dbRecord.password)).toBe(false)
			expect(dbRecord.passwordChangeAt).toBeInstanceOf(Date)
			expect(User.fromPrimitives(dbRecord).mustChangePassword(90)).toBe(false)
		})
	})
})
