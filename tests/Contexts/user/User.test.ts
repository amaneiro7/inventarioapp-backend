import { User } from '../../../src/Contexts/User/user/domain/entity/User'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { type UserAuth } from '../../../src/Contexts/User/user/domain/entity/User.dto'

describe('User Entity', () => {
	const baseUserPrimitives: UserAuth = {
		id: '07b2914d-9a6c-4633-961a-26de38399b8f',
		employeeId: 'f47ac10b-58cc-4372-a567-0e02b2c3d479',
		roleId: 1,
		password: 'hashedPassword',
		status: UserStatusEnum.ACTIVE,
		passwordChangeAt: new Date(),
		passwordNeverExpires: false,
		lastLoginAt: null,
		lastLoginIp: null,
		failedAttemps: 0,
		lockoutUntil: null,
		passwordHistory: []
	}

	it('should create a User instance from primitives', () => {
		const user = User.fromPrimitives(baseUserPrimitives)
		expect(user).toBeInstanceOf(User)
		expect(user.idValue).toBe(baseUserPrimitives.id)
	})

	it('isLocked should return false for an ACTIVE user', () => {
		const user = User.fromPrimitives({
			...baseUserPrimitives,
			status: UserStatusEnum.ACTIVE
		})
		expect(user.isLocked()).toBe(false)
	})

	it('isLocked should return true for a LOCKED user with active lockoutUntil', () => {
		const user = User.fromPrimitives({
			...baseUserPrimitives,
			status: UserStatusEnum.LOCKED,
			lockoutUntil: new Date(Date.now() + 60_000)
		})
		expect(user.isLocked()).toBe(true)
	})

	it('isLocked should return false for a LOCKED user whose lockoutUntil expired', () => {
		const user = User.fromPrimitives({
			...baseUserPrimitives,
			status: UserStatusEnum.LOCKED,
			lockoutUntil: new Date(Date.now() - 60_000)
		})
		expect(user.isLocked()).toBe(false)
	})

	it('isLocked should return true for a SUSPENDED user', () => {
		const user = User.fromPrimitives({
			...baseUserPrimitives,
			status: UserStatusEnum.SUSPENDED
		})
		expect(user.isLocked()).toBe(true)
	})

	it('should increment failed attempts and lock account when reaching maxAttempts', () => {
		const user = User.fromPrimitives(baseUserPrimitives)
		user.increaseFailedAttepns({ lockoutTimeInMinutes: 15, maxAttempts: 2 })
		expect(user.failedAttempsValue).toBe(1)
		expect(user.isLocked()).toBe(false)

		user.increaseFailedAttepns({ lockoutTimeInMinutes: 15, maxAttempts: 2 })
		expect(user.failedAttempsValue).toBe(2)
		expect(user.statusValue).toBe(UserStatusEnum.LOCKED)
		expect(user.isLocked()).toBe(true)
	})

	it('should reset failed attempts and record login IP on successLogin', () => {
		const user = User.fromPrimitives({
			...baseUserPrimitives,
			failedAttemps: 2
		})
		user.successLogin('10.0.0.15')

		expect(user.failedAttempsValue).toBe(0)
		expect(user.lastLoginIpValue).toBe('10.0.0.15')
		expect(user.statusValue).toBe(UserStatusEnum.ACTIVE)
	})
})
