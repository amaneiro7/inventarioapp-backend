import { randomUUID } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { PingService } from '../../../src/Contexts/Shared/domain/Monitoring/application/PingService'
import { UserDisabledAccount } from '../../../src/Contexts/User/user/application/UserDisabledAccount'
import { UserResetPassword } from '../../../src/Contexts/User/user/application/UserResetPassword'
import { UserUpdater } from '../../../src/Contexts/User/user/application/UserUpdater'
import { UserChangePassword } from '../../../src/Contexts/User/user/application/UserChangePassword'
import { PasswordService } from '../../../src/Contexts/User/user/domain/service/PasswordService'
import { UserStatusEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserStatus'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import { type TokenDenylistService } from '../../../src/Contexts/Auth/domain/service/TokenDenylistService'
import { type UserRepository } from '../../../src/Contexts/User/user/domain/Repository/UserRepository'
import { type RoleRepository } from '../../../src/Contexts/User/Role/domain/repository/RoleRepository'
import { type SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import { type Logger } from '../../../src/Contexts/Shared/domain/Logger'
import { type JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'

const mockManualDownloader = {
	run: jest.fn().mockResolvedValue({
		absolutePath: '/tmp/manual.pdf',
		originalFileName: 'manual.pdf',
		mimeType: 'application/pdf'
	})
}

jest.mock('../../../src/apps/di/container', () => ({
	container: {
		resolve: jest.fn(() => mockManualDownloader)
	}
}))

describe('Security Hardening Final (#5, #11)', () => {
	const mockLogger: Logger = { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() }

	it('PingService rejects non-IP strings and flag-like inputs before executing ping (#11)', async () => {
		const pingService = new PingService({ logger: mockLogger })
		await expect(pingService.pingIp({ ipAddress: '-c 1 8.8.8.8' })).rejects.toThrow('Dirección IP inválida')
		await expect(pingService.pingIp({ ipAddress: '127.0.0.1; whoami' })).rejects.toThrow('Dirección IP inválida')
		await expect(pingService.pingIp({ ipAddress: 'not-an-ip' })).rejects.toThrow('Dirección IP inválida')
		await expect(pingService.pingIp({ ipAddress: '   ' })).rejects.toThrow('Dirección IP inválida')
	})

	it('ManualDownloadController sets X-Content-Type-Options: nosniff header (#11)', async () => {
		const { ManualDownloadController } =
			require('../../../src/apps/controllers/knowledge-base/manual.download.controller') as typeof import('../../../src/apps/controllers/knowledge-base/manual.download.controller')

		const controller = new ManualDownloadController()
		const req = { params: { id: randomUUID() } } as unknown as Request
		const res = {
			setHeader: jest.fn(),
			download: jest.fn((_p, _n, cb) => cb?.()),
			headersSent: false
		} as unknown as Response
		const next = jest.fn() as NextFunction

		await controller.run(req, res, next)

		expect(res.setHeader).toHaveBeenCalledWith('Content-Type', 'application/pdf')
		expect(res.setHeader).toHaveBeenCalledWith('X-Content-Type-Options', 'nosniff')
		expect(res.download).toHaveBeenCalled()
		expect(next).not.toHaveBeenCalled()
	})

	it('revokes user sessions on disable, reset password, change password, and role update (#5)', async () => {
		const userId = randomUUID()
		const currentPasswordHash = PasswordService.hash('OldPass123!')
		const newDefaultHash = PasswordService.hash('DefaultPass123!')
		const baseUser = {
			id: userId,
			employeeId: randomUUID(),
			roleId: '2',
			userType: UserTypeEnum.STAFF,
			password: currentPasswordHash,
			status: UserStatusEnum.ACTIVE,
			passwordChangeAt: new Date(),
			passwordNeverExpires: false,
			lastLoginAt: null,
			lastLoginIp: null,
			failedAttemps: 0,
			lockoutUntil: null,
			passwordHistory: []
		}

		const userRepository = {
			findById: jest.fn().mockResolvedValue(baseUser),
			save: jest.fn().mockResolvedValue(baseUser),
			countActiveAdmins: jest.fn().mockResolvedValue(2)
		} as unknown as jest.Mocked<UserRepository>
		const roleRepository = {
			findById: jest.fn().mockResolvedValue({ id: 3, name: 'Coordinador' })
		} as unknown as jest.Mocked<RoleRepository>
		const settingsFinder = {
			run: jest.fn().mockResolvedValue({ value: newDefaultHash })
		} as unknown as jest.Mocked<SettingsFinder>
		const eventBus = {
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>
		const revokeUserSessions = jest.fn().mockResolvedValue(undefined)
		const tokenDenylistService = { revokeUserSessions } as unknown as TokenDenylistService

		const adminActor = { sub: randomUUID(), roleId: '1' } as JwtPayloadUser

		await new UserDisabledAccount({ userRepository, eventBus, tokenDenylistService }).run({
			id: userId,
			user: adminActor
		})
		await new UserResetPassword({ userRepository, settingsFinder, eventBus, tokenDenylistService }).run({
			id: userId,
			user: adminActor
		})
		await new UserUpdater({ userRepository, roleRepository, eventBus, tokenDenylistService }).run({
			id: userId,
			params: { roleId: 3 },
			user: adminActor
		})
		await new UserChangePassword({ userRepository, eventBus, tokenDenylistService }).run({
			payload: { sub: userId } as JwtPayloadUser,
			password: 'OldPass123!',
			newPassword: 'NewStrongPass123!',
			reTypePassword: 'NewStrongPass123!'
		})

		expect(revokeUserSessions).toHaveBeenCalledTimes(4)
		expect(revokeUserSessions).toHaveBeenNthCalledWith(1, userId)
		expect(revokeUserSessions).toHaveBeenNthCalledWith(2, userId)
		expect(revokeUserSessions).toHaveBeenNthCalledWith(3, userId)
		expect(revokeUserSessions).toHaveBeenNthCalledWith(4, userId)
	})
})
