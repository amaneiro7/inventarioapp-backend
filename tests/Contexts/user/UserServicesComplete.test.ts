import { randomUUID } from 'node:crypto'
import { CreateUserFromEmployee } from '../../../src/Contexts/User/user/application/CreateUserFromEmployee'
import { DeactivateUserOnEmployeeTerminated } from '../../../src/Contexts/User/user/application/DeactivateUserOnEmployeeTerminated'
import { UserDesactivateAccount } from '../../../src/Contexts/User/user/application/UserDesactivateAccount'
import { UserDisabledAccount } from '../../../src/Contexts/User/user/application/UserDisabledAccount'
import { UserReactivateAccount } from '../../../src/Contexts/User/user/application/UserReactivateAccount'
import { UserUnlockAccount } from '../../../src/Contexts/User/user/application/UserUnlockAccount'
import { UserResetPassword } from '../../../src/Contexts/User/user/application/UserResetPassword'
import { UserUpdater } from '../../../src/Contexts/User/user/application/UserUpdater'
import { UserFinder } from '../../../src/Contexts/User/user/application/UserFinder'
import { UserFinderAll } from '../../../src/Contexts/User/user/application/UserFinderAll'
import { UserFinderByEmail } from '../../../src/Contexts/User/user/application/UserFindByEmail'
import { Criteria } from '../../../src/Contexts/Shared/domain/criteria/Criteria'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import { ADMIN_ROLE_ID, PORTAL_ROLE_ID, STANDARD_ROLE_ID } from '../../../src/Contexts/User/Role/domain/RoleOptions'
import { RoleDoesNotExistError } from '../../../src/Contexts/User/Role/domain/errors/RoleDoesNotExistError'
import { EmployeeTypesEnum } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { EmployeeDoesNotExistError } from '../../../src/Contexts/employee/Employee/domain/Errors/EmployeeDoesNotExistError'
import { EmployeeTerminatedDomainEvent } from '../../../src/Contexts/employee/Employee/domain/event/EmployeeTerminatedDomainEvent'
import { UserDoesNotExistError } from '../../../src/Contexts/User/user/domain/Errors/UserDoesNotExistError'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { type UserRepository } from '../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type RoleRepository } from '../../../src/Contexts/User/Role/domain/repository/RoleRepository'
import { type EmployeeRepository } from '../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import { type SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'

describe('User Application Services (Complete Coverage)', () => {
	const userId = randomUUID()
	const employeeId = randomUUID()
	const defaultHash = '$2b$10$defaultHash1234567890123456789012345678901234567890'
	const adminActor = { sub: randomUUID(), roleId: String(ADMIN_ROLE_ID) } as JwtPayloadUser
	const stdActor = { sub: randomUUID(), roleId: String(STANDARD_ROLE_ID) } as JwtPayloadUser

	const buildEmployee = (overrides: Record<string, unknown> = {}) => ({
		id: employeeId,
		name: 'Ana',
		lastName: 'Gomez',
		userName: 'agomez',
		email: 'agomez@example.com',
		type: EmployeeTypesEnum.REGULAR,
		isStillWorking: true,
		employeeCode: 3001,
		nationality: 'V',
		cedula: 20123456,
		locationId: null,
		unidadId: null,
		cargoId: null,
		extension: [],
		phone: [],
		version: 0,
		...overrides
	})

	const buildUser = (overrides: Record<string, unknown> = {}) => ({
		id: userId,
		employeeId,
		roleId: String(STANDARD_ROLE_ID),
		userType: UserTypeEnum.STAFF,
		password: '$2b$10$storedHash12345678901234567890123456789012345678901',
		status: UserStatusEnum.ACTIVE,
		passwordChangeAt: new Date(),
		passwordNeverExpires: false,
		lastLoginAt: null,
		lastLoginIp: null,
		failedAttemps: 0,
		lockoutUntil: null,
		passwordHistory: [],
		employee: buildEmployee(),
		role: { id: STANDARD_ROLE_ID, name: 'Estandar' },
		...overrides
	})

	let userRepository: jest.Mocked<UserRepository>
	let employeeRepository: jest.Mocked<EmployeeRepository>
	let roleRepository: jest.Mocked<RoleRepository>
	let settingsFinder: jest.Mocked<SettingsFinder>
	let eventBus: jest.Mocked<EventBus>

	beforeEach(() => {
		userRepository = {
			findById: jest.fn(),
			searchByEmployeeId: jest.fn(),
			searchAll: jest.fn(),
			save: jest.fn().mockImplementation(async payload => ({
				...payload,
				employee: buildEmployee(),
				role: { id: Number(payload.roleId), name: 'Estandar' }
			})),
			countActiveAdmins: jest.fn().mockResolvedValue(2),
			delete: jest.fn()
		} as unknown as jest.Mocked<UserRepository>

		employeeRepository = {
			findById: jest.fn(),
			findByEmail: jest.fn(),
			save: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<EmployeeRepository>

		roleRepository = {
			findById: jest.fn().mockResolvedValue({ id: STANDARD_ROLE_ID, name: 'Estandar' })
		} as unknown as jest.Mocked<RoleRepository>

		settingsFinder = {
			run: jest.fn().mockResolvedValue({ value: defaultHash })
		} as unknown as jest.Mocked<SettingsFinder>

		eventBus = {
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>
	})

	describe('CreateUserFromEmployee edge cases', () => {
		it('validates employee existence, role existence, userType/employeeType compatibility, and duplicates', async () => {
			const creator = new CreateUserFromEmployee({
				userRepository,
				roleRepository,
				employeeRepository,
				settingsFinder,
				eventBus
			})

			// Employee does not exist
			employeeRepository.findById.mockResolvedValueOnce(null)
			await expect(creator.run({ payload: { employeeId, roleId: STANDARD_ROLE_ID } })).rejects.toThrow(
				EmployeeDoesNotExistError
			)

			// Generic employee cannot be PORTAL
			employeeRepository.findById.mockResolvedValueOnce(
				buildEmployee({ type: EmployeeTypesEnum.GENERIC, cedula: null, employeeCode: null }) as never
			)
			await expect(
				creator.run({
					payload: { employeeId, roleId: STANDARD_ROLE_ID, userType: UserTypeEnum.PORTAL },
					user: adminActor
				})
			).rejects.toThrow(InvalidArgumentError)

			// Regular employee cannot be SYSTEM
			employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)
			await expect(
				creator.run({
					payload: { employeeId, roleId: STANDARD_ROLE_ID, userType: UserTypeEnum.SYSTEM },
					user: adminActor
				})
			).rejects.toThrow(InvalidArgumentError)

			// Non-admin cannot create SYSTEM account
			employeeRepository.findById.mockResolvedValueOnce(
				buildEmployee({ type: EmployeeTypesEnum.GENERIC, cedula: null, employeeCode: null }) as never
			)
			await expect(
				creator.run({
					payload: { employeeId, roleId: STANDARD_ROLE_ID, userType: UserTypeEnum.SYSTEM },
					user: stdActor
				})
			).rejects.toThrow(ForbiddenError)

			// Role does not exist
			employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)
			roleRepository.findById.mockResolvedValueOnce(null)
			await expect(creator.run({ payload: { employeeId, roleId: 999 } })).rejects.toThrow(InvalidArgumentError)

			// Existing STAFF user cannot be duplicated
			employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)
			userRepository.searchByEmployeeId.mockResolvedValueOnce(
				buildUser({ userType: UserTypeEnum.STAFF }) as never
			)
			await expect(creator.run({ payload: { employeeId, roleId: STANDARD_ROLE_ID } })).rejects.toThrow(
				InvalidArgumentError
			)

			// Existing PORTAL user with target PORTAL cannot be duplicated
			employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)
			userRepository.searchByEmployeeId.mockResolvedValueOnce(
				buildUser({ userType: UserTypeEnum.PORTAL, roleId: String(PORTAL_ROLE_ID) }) as never
			)
			await expect(
				creator.run({ payload: { employeeId, roleId: PORTAL_ROLE_ID, userType: UserTypeEnum.PORTAL } })
			).rejects.toThrow(InvalidArgumentError)
		})
	})

	describe('UserDesactivateAccount & DeactivateUserOnEmployeeTerminated', () => {
		it('UserDesactivateAccount is a silent no-op when no user exists for employeeId', async () => {
			userRepository.searchByEmployeeId.mockResolvedValueOnce(null)
			const useCase = new UserDesactivateAccount({ userRepository, eventBus })

			await useCase.run({ employeeId })

			expect(userRepository.save).not.toHaveBeenCalled()
			expect(eventBus.publish).not.toHaveBeenCalled()
		})

		it('UserDesactivateAccount suspends user and publishes event when user exists', async () => {
			userRepository.searchByEmployeeId.mockResolvedValueOnce(buildUser() as never)
			const useCase = new UserDesactivateAccount({ userRepository, eventBus })

			await useCase.run({ employeeId })

			expect(userRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ employeeId, status: UserStatusEnum.SUSPENDED })
			)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})

		it('DeactivateUserOnEmployeeTerminated subscribes to EmployeeTerminatedDomainEvent and delegates deactivation', async () => {
			const userDesactivateAccount = {
				run: jest.fn().mockResolvedValue(undefined)
			} as unknown as UserDesactivateAccount
			const subscriber = new DeactivateUserOnEmployeeTerminated({ userDesactivateAccount })

			expect(subscriber.subscribedTo()).toEqual([EmployeeTerminatedDomainEvent])

			const event = new EmployeeTerminatedDomainEvent({
				aggregateId: employeeId,
				isStillWorking: false,
				type: EmployeeTypesEnum.REGULAR
			})
			await subscriber.on(event)

			expect(userDesactivateAccount.run).toHaveBeenCalledWith({ employeeId })
		})
	})

	describe('UserDisabledAccount, UserReactivateAccount, UserUnlockAccount & UserResetPassword', () => {
		it('allows Admin to disable another active Admin when countActiveAdmins >= 2', async () => {
			userRepository.findById.mockResolvedValueOnce(
				buildUser({ roleId: String(ADMIN_ROLE_ID), userType: UserTypeEnum.STAFF }) as never
			)
			userRepository.countActiveAdmins.mockResolvedValueOnce(2)

			const disabler = new UserDisabledAccount({ userRepository, eventBus })
			await disabler.run({ id: userId, user: adminActor })

			expect(userRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ id: userId, status: UserStatusEnum.SUSPENDED })
			)
		})

		it('blocks non-Admin from reactivating or unlocking Admin/SYSTEM accounts and handles missing users', async () => {
			const adminRecord = buildUser({
				roleId: String(ADMIN_ROLE_ID),
				userType: UserTypeEnum.SYSTEM,
				status: UserStatusEnum.SUSPENDED
			})
			const reactivator = new UserReactivateAccount({
				userRepository,
				employeeRepository,
				settingsFinder,
				eventBus
			})

			userRepository.findById.mockResolvedValueOnce(null)
			await expect(reactivator.run({ id: userId, user: adminActor })).rejects.toThrow(UserDoesNotExistError)

			userRepository.findById.mockResolvedValueOnce(adminRecord as never)
			await expect(reactivator.run({ id: userId, user: stdActor })).rejects.toThrow(ForbiddenError)

			const unlocker = new UserUnlockAccount({ userRepository, eventBus })
			userRepository.findById.mockResolvedValueOnce(null)
			await expect(unlocker.run({ id: userId, user: adminActor })).rejects.toThrow(UserDoesNotExistError)

			userRepository.findById.mockResolvedValueOnce(
				buildUser({
					roleId: String(ADMIN_ROLE_ID),
					userType: UserTypeEnum.SYSTEM,
					status: UserStatusEnum.LOCKED
				}) as never
			)
			await expect(unlocker.run({ id: userId, user: stdActor })).rejects.toThrow(ForbiddenError)
		})

		it('UserReactivateAccount keeps existing password when resetPassword is false and resets when omitted/true', async () => {
			const originalDate = new Date('2026-10-15T12:00:00.000Z')
			const originalHash = '$2b$10$originalHashValue12345678901234567890123456789012345'
			const reactivator = new UserReactivateAccount({
				userRepository,
				employeeRepository,
				settingsFinder,
				eventBus
			})

			userRepository.findById.mockResolvedValueOnce(
				buildUser({
					status: UserStatusEnum.SUSPENDED,
					userType: UserTypeEnum.STAFF,
					password: originalHash,
					passwordChangeAt: originalDate
				}) as never
			)
			employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)
			await reactivator.run({ id: userId, user: adminActor, resetPassword: false })

			expect(settingsFinder.run).not.toHaveBeenCalled()
			expect(userRepository.save).toHaveBeenLastCalledWith(
				expect.objectContaining({
					id: userId,
					status: UserStatusEnum.ACTIVE,
					password: originalHash,
					passwordChangeAt: originalDate
				})
			)

			userRepository.findById.mockResolvedValueOnce(
				buildUser({
					status: UserStatusEnum.SUSPENDED,
					userType: UserTypeEnum.STAFF,
					password: originalHash,
					passwordChangeAt: originalDate
				}) as never
			)
			employeeRepository.findById.mockResolvedValueOnce(buildEmployee() as never)
			await reactivator.run({ id: userId, user: adminActor })

			expect(settingsFinder.run).toHaveBeenCalledTimes(1)
			expect(userRepository.save).toHaveBeenLastCalledWith(
				expect.objectContaining({
					id: userId,
					status: UserStatusEnum.ACTIVE,
					password: defaultHash,
					passwordChangeAt: null
				})
			)
		})

		it('UserResetPassword validates UUID, existence, and resets passwordChangeAt to null', async () => {
			const resetter = new UserResetPassword({ userRepository, settingsFinder, eventBus })

			await expect(resetter.run({ id: 'invalid-uuid', user: adminActor })).rejects.toThrow(InvalidArgumentError)

			userRepository.findById.mockResolvedValueOnce(null)
			await expect(resetter.run({ id: userId, user: adminActor })).rejects.toThrow(UserDoesNotExistError)

			userRepository.findById.mockResolvedValueOnce(buildUser() as never)
			await resetter.run({ id: userId, user: adminActor })
			expect(userRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: userId,
					password: defaultHash,
					passwordChangeAt: null
				})
			)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})
	})

	describe('UserUpdater', () => {
		it('updates roleId/userType, skips no-op saves, validates role existence, and allows demoting Admin when >= 2 active', async () => {
			const updater = new UserUpdater({ userRepository, roleRepository, eventBus })

			await expect(updater.run({ id: 'not-a-uuid', params: { roleId: '3' } })).rejects.toThrow(
				InvalidArgumentError
			)

			userRepository.findById.mockResolvedValueOnce(null)
			await expect(updater.run({ id: userId, params: { roleId: '3' } })).rejects.toThrow(UserDoesNotExistError)

			// No changes -> no save
			userRepository.findById.mockResolvedValueOnce(
				buildUser({ roleId: '2', userType: UserTypeEnum.STAFF }) as never
			)
			await updater.run({ id: userId, params: { roleId: '2', userType: UserTypeEnum.STAFF }, user: adminActor })
			expect(userRepository.save).not.toHaveBeenCalled()

			// Role does not exist
			userRepository.findById.mockResolvedValueOnce(buildUser({ roleId: '2' }) as never)
			roleRepository.findById.mockResolvedValueOnce(null)
			await expect(updater.run({ id: userId, params: { roleId: '999' }, user: adminActor })).rejects.toThrow(
				RoleDoesNotExistError
			)

			// Valid role + userType update
			userRepository.findById.mockResolvedValueOnce(
				buildUser({ roleId: '2', userType: UserTypeEnum.STAFF }) as never
			)
			roleRepository.findById.mockResolvedValueOnce({ id: 3, name: 'Especialista' })
			await updater.run({ id: userId, params: { roleId: '3', userType: UserTypeEnum.PORTAL }, user: adminActor })
			expect(userRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ id: userId, roleId: '3', userType: UserTypeEnum.PORTAL })
			)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)

			// Demoting one Admin succeeds when there are 2 active admins
			userRepository.findById.mockResolvedValueOnce(buildUser({ roleId: String(ADMIN_ROLE_ID) }) as never)
			userRepository.countActiveAdmins.mockResolvedValueOnce(2)
			roleRepository.findById.mockResolvedValueOnce({ id: STANDARD_ROLE_ID, name: 'Estandar' })
			await updater.run({ id: userId, params: { roleId: String(STANDARD_ROLE_ID) }, user: adminActor })
			expect(userRepository.save).toHaveBeenLastCalledWith(
				expect.objectContaining({ id: userId, roleId: String(STANDARD_ROLE_ID) })
			)
		})
	})

	describe('UserFinder, UserFinderAll & UserFinderByEmail', () => {
		it('UserFinder hides missing/admin users, allows skipAdminCheck, and omits sensitive fields', async () => {
			const finder = new UserFinder({ userRepository })

			userRepository.findById.mockResolvedValueOnce(null)
			await expect(finder.run({ id: userId, user: adminActor })).rejects.toThrow(UserDoesNotExistError)

			const adminRecord = buildUser({ roleId: String(ADMIN_ROLE_ID), userType: undefined })
			userRepository.findById.mockResolvedValueOnce(adminRecord as never)
			await expect(finder.run({ id: userId })).rejects.toThrow(UserDoesNotExistError)

			userRepository.findById.mockResolvedValueOnce(adminRecord as never)
			const result = await finder.run({ id: userId, skipAdminCheck: true })
			expect(result.userType).toBe(UserTypeEnum.STAFF)
			expect(result.userName).toBe('agomez')
			expect('password' in result).toBe(false)
			expect('passwordHistory' in result).toBe(false)
			expect('failedAttemps' in result).toBe(false)
			expect('lockoutUntil' in result).toBe(false)
		})

		it('UserFinderAll calculates pagination and defaults userType to STAFF', async () => {
			const finderAll = new UserFinderAll({ userRepository })
			userRepository.searchAll.mockResolvedValueOnce({
				data: [buildUser({ userType: undefined }) as never],
				total: 25
			})

			const res = await finderAll.run({
				criteria: Criteria.fromPrimitives([], undefined, undefined, 10, 0),
				user: adminActor
			})

			expect(res.data[0].userType).toBe(UserTypeEnum.STAFF)
			expect('password' in res.data[0]).toBe(false)
			expect(res.info).toEqual({ total: 25, page: 1, totalPage: 3 })
			expect(finderAll.calcularPaginas(25, 0)).toBe(1)
			expect(finderAll.calcularPaginas(25, null)).toBe(1)
			expect(finderAll.calcularPaginas(21, 10)).toBe(3)
		})

		it('UserFinderByEmail finds regular user, hides Admin accounts, and throws when employee or user is missing', async () => {
			const finderByEmail = new UserFinderByEmail({ userRepository, employeeRepository })

			// Missing employee
			employeeRepository.findByEmail.mockResolvedValueOnce(null)
			await expect(finderByEmail.run({ email: 'missing@example.com' })).rejects.toThrow(UserDoesNotExistError)

			// Employee exists, user missing
			employeeRepository.findByEmail.mockResolvedValueOnce(buildEmployee() as never)
			userRepository.searchByEmployeeId.mockResolvedValueOnce(null)
			await expect(finderByEmail.run({ email: 'agomez@example.com' })).rejects.toThrow(UserDoesNotExistError)

			// Admin user is hidden
			employeeRepository.findByEmail.mockResolvedValueOnce(buildEmployee() as never)
			userRepository.searchByEmployeeId.mockResolvedValueOnce(
				buildUser({ roleId: String(ADMIN_ROLE_ID) }) as never
			)
			await expect(finderByEmail.run({ email: 'agomez@example.com' })).rejects.toThrow(UserDoesNotExistError)

			// Regular user returned without sensitive fields
			employeeRepository.findByEmail.mockResolvedValueOnce(buildEmployee() as never)
			userRepository.searchByEmployeeId.mockResolvedValueOnce(buildUser({ userType: undefined }) as never)
			const found = await finderByEmail.run({ email: 'agomez@example.com' })
			expect(found.id).toBe(userId)
			expect(found.userName).toBe('agomez')
			expect(found.userType).toBe(UserTypeEnum.STAFF)
			expect('password' in found).toBe(false)
			expect('passwordHistory' in found).toBe(false)
		})
	})
})
