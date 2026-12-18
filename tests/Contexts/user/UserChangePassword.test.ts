import { randomUUID } from 'node:crypto'
import { UserChangePassword } from '../../../src/Contexts/User/user/application/UserChangePassword'
import { PasswordService } from '../../../src/Contexts/User/user/domain/service/PasswordService'
import { InvalidCredentialsError } from '../../../src/Contexts/Auth/domain/error/InvalidCredentialsError'
import { type UserRepository } from '../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'

describe('UserChangePassword', () => {
	const userId = randomUUID()
	const employeeId = randomUUID()

	const buildStoredUser = () => ({
		id: userId,
		employeeId,
		roleId: 1,
		password: PasswordService.hash('CurrentPass123!'),
		status: UserStatusEnum.ACTIVE,
		passwordChangeAt: new Date(),
		passwordNeverExpires: false,
		lastLoginAt: null,
		lastLoginIp: null,
		failedAttemps: 0,
		lockoutUntil: null,
		passwordHistory: []
	})

	it('should throw InvalidCredentialsError and not save when current password does not match', async () => {
		const userRepository = {
			findById: jest.fn().mockResolvedValue(buildStoredUser()),
			save: jest.fn()
		} as unknown as jest.Mocked<UserRepository>
		const eventBus = { publish: jest.fn() } as unknown as jest.Mocked<EventBus>

		const useCase = new UserChangePassword({ userRepository, eventBus })
		const payload = { sub: userId, employeeId, roleId: '1' } as JwtPayloadUser

		await expect(
			useCase.run({
				payload,
				password: 'WrongPassword!',
				newPassword: 'NewPassword123!',
				reTypePassword: 'NewPassword123!'
			})
		).rejects.toThrow(InvalidCredentialsError)

		expect(userRepository.save).not.toHaveBeenCalled()
		expect(eventBus.publish).not.toHaveBeenCalled()
	})

	it('should update password and publish domain events when current password matches', async () => {
		const userRepository = {
			findById: jest.fn().mockResolvedValue(buildStoredUser()),
			save: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<UserRepository>
		const eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>

		const useCase = new UserChangePassword({ userRepository, eventBus })
		const payload = { sub: userId, employeeId, roleId: '1' } as JwtPayloadUser

		await useCase.run({
			payload,
			password: 'CurrentPass123!',
			newPassword: 'NewPassword123!',
			reTypePassword: 'NewPassword123!'
		})

		expect(userRepository.save).toHaveBeenCalledTimes(1)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})
})
