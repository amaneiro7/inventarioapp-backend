import { randomUUID } from 'node:crypto'
import type { NextFunction, Request, Response } from 'express'
import { createPublicClientMiddleware } from '../../../../src/apps/Middleware/publicClientMiddleware'
import {
	getTrustedClientIp,
	ipMatchesCidrOrSubnet,
	isPrivateOrLoopbackIp
} from '../../../../src/Contexts/Shared/infrastructure/utils/networkRange'
import { EmployeeSignatureFinder } from '../../../../src/Contexts/employee/Employee/application/EmployeeSignatureFinder'
import { EmployeeDoesNotExistError } from '../../../../src/Contexts/employee/Employee/domain/Errors/EmployeeDoesNotExistError'
import { ForbiddenError } from '../../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { AppSettingKeys } from '../../../../src/Contexts/AppSettings/domain/entity/SettingsKeys'
import type { SettingsFinder } from '../../../../src/Contexts/AppSettings/application/SettingsFinder'
import type { EmployeeRepository } from '../../../../src/Contexts/employee/Employee/domain/Repository/EmployeeRepository'

describe('Public Employee Signature Security (#4)', () => {
	describe('networkRange helpers', () => {
		it('classifies RFC1918 private and loopback IPs accurately and rejects public IPs', () => {
			expect(isPrivateOrLoopbackIp('127.0.0.1')).toBe(true)
			expect(isPrivateOrLoopbackIp('::1')).toBe(true)
			expect(isPrivateOrLoopbackIp('::ffff:10.235.1.10')).toBe(true)
			expect(isPrivateOrLoopbackIp('10.0.0.5')).toBe(true)
			expect(isPrivateOrLoopbackIp('172.16.0.1')).toBe(true)
			expect(isPrivateOrLoopbackIp('172.31.255.254')).toBe(true)
			expect(isPrivateOrLoopbackIp('192.168.11.8')).toBe(true)
			expect(isPrivateOrLoopbackIp('fd00::1')).toBe(true)
			expect(isPrivateOrLoopbackIp('fe80::1')).toBe(true)

			expect(isPrivateOrLoopbackIp('172.15.255.255')).toBe(false)
			expect(isPrivateOrLoopbackIp('172.32.0.1')).toBe(false)
			expect(isPrivateOrLoopbackIp('8.8.8.8')).toBe(false)
			expect(isPrivateOrLoopbackIp('190.200.1.1')).toBe(false)
			expect(isPrivateOrLoopbackIp('not-an-ip')).toBe(false)
		})

		it('matches IPv4 CIDRs and plain subnet IPs with default prefix', () => {
			expect(ipMatchesCidrOrSubnet('10.20.30.45', '10.20.30.0/24')).toBe(true)
			expect(ipMatchesCidrOrSubnet('10.20.31.45', '10.20.30.0/24')).toBe(false)
			expect(ipMatchesCidrOrSubnet('192.168.11.50', '192.168.11.0', 24)).toBe(true)
			expect(ipMatchesCidrOrSubnet('192.168.12.50', '192.168.11.0', 24)).toBe(false)
			expect(ipMatchesCidrOrSubnet('172.20.5.9', '172.20.5.9', 32)).toBe(true)
			expect(ipMatchesCidrOrSubnet('172.20.5.10', '172.20.5.9', 32)).toBe(false)
		})

		it('uses Express req.ip instead of raw client-supplied X-Forwarded-For prefix', () => {
			const req = {
				ip: '203.0.113.25',
				headers: { 'x-forwarded-for': '10.0.0.1, 203.0.113.25' },
				socket: { remoteAddress: '127.0.0.1' }
			} as unknown as Request
			expect(getTrustedClientIp(req)).toBe('203.0.113.25')
		})
	})

	describe('createPublicClientMiddleware', () => {
		const buildReq = (clientId: string | undefined, ip: string): Request =>
			({
				header: jest.fn((name: string) => (name.toLowerCase() === 'x-client-id' ? clientId : undefined)),
				ip,
				socket: { remoteAddress: ip }
			}) as unknown as Request

		it('validates x-client-id and restricts to private/loopback network by default (Option A)', async () => {
			const middleware = createPublicClientMiddleware({
				clientId: 'corporate-signature-widget',
				restrictToPrivateNetwork: true,
				strictLocationSubnets: false,
				extraCidrs: []
			})

			const res = {} as Response

			const badClientNext = jest.fn() as NextFunction
			await middleware(buildReq('wrong-id', '10.0.0.5'), res, badClientNext)
			expect(badClientNext).toHaveBeenCalledWith(expect.any(ForbiddenError))

			const publicIpNext = jest.fn() as NextFunction
			await middleware(buildReq('corporate-signature-widget', '8.8.8.8'), res, publicIpNext)
			expect(publicIpNext).toHaveBeenCalledWith(expect.any(ForbiddenError))

			const privateIpNext = jest.fn() as NextFunction
			await middleware(buildReq('corporate-signature-widget', '192.168.11.42'), res, privateIpNext)
			expect(privateIpNext).toHaveBeenCalledWith()
		})

		it('enforces cached location subnets and extraCidrs when strictLocationSubnets is true', async () => {
			const loadLocationSubnets = jest.fn().mockResolvedValue(['10.20.30.0/24', '192.168.11.0'])
			const middleware = createPublicClientMiddleware({
				clientId: 'corporate-signature-widget',
				restrictToPrivateNetwork: true,
				strictLocationSubnets: true,
				extraCidrs: ['172.25.0.0/16'],
				loadLocationSubnets,
				cacheTtlMs: 60_000
			})

			const res = {} as Response

			const allowedSubnetNext = jest.fn() as NextFunction
			await middleware(buildReq('corporate-signature-widget', '10.20.30.99'), res, allowedSubnetNext)
			expect(allowedSubnetNext).toHaveBeenCalledWith()

			const allowedPlainSubnetNext = jest.fn() as NextFunction
			await middleware(buildReq('corporate-signature-widget', '192.168.11.7'), res, allowedPlainSubnetNext)
			expect(allowedPlainSubnetNext).toHaveBeenCalledWith()
			expect(loadLocationSubnets).toHaveBeenCalledTimes(1)

			const deniedPrivateNext = jest.fn() as NextFunction
			await middleware(buildReq('corporate-signature-widget', '10.99.99.5'), res, deniedPrivateNext)
			expect(deniedPrivateNext).toHaveBeenCalledWith(expect.any(ForbiddenError))

			const extraCidrNext = jest.fn() as NextFunction
			await middleware(buildReq('corporate-signature-widget', '172.25.10.2'), res, extraCidrNext)
			expect(extraCidrNext).toHaveBeenCalledWith()
		})
	})

	describe('EmployeeSignatureFinder', () => {
		const buildEmployee = (isStillWorking: boolean) => ({
			id: randomUUID(),
			userName: 'jdoe',
			name: 'John',
			lastName: 'Doe',
			email: 'jdoe@corp.test',
			isStillWorking,
			extension: ['02125551111'],
			phone: ['04145552222'],
			cargo: { name: 'Analista' },
			unidad: { full_chain: { levels: ['VPE Tech', 'VP Infra'] } },
			location: { name: 'Torre', typeOfSiteId: '1', site: { address: 'Av. Principal' } }
		})

		it('returns an identical uniform 404 message for missing and inactive employees', async () => {
			const employeeRepository = {
				findByUserName: jest.fn(),
				findByEmployeeCode: jest.fn()
			} as unknown as jest.Mocked<EmployeeRepository>

			const finder = new EmployeeSignatureFinder({ employeeRepository })

			employeeRepository.findByUserName.mockResolvedValueOnce(null)
			let missingErr: unknown
			try {
				await finder.run({ identifier: 'ghost' })
			} catch (err) {
				missingErr = err
			}

			employeeRepository.findByUserName.mockResolvedValueOnce(buildEmployee(false) as never)
			let inactiveErr: unknown
			try {
				await finder.run({ identifier: 'jdoe' })
			} catch (err) {
				inactiveErr = err
			}

			expect(missingErr).toBeInstanceOf(EmployeeDoesNotExistError)
			expect(inactiveErr).toBeInstanceOf(EmployeeDoesNotExistError)
			expect((inactiveErr as Error).message).toBe((missingErr as Error).message)
		})

		it('respects PUBLIC_SIGNATURE_INCLUDE_PHONE setting when formatting numbers', async () => {
			const employeeRepository = {
				findByUserName: jest.fn().mockResolvedValue(buildEmployee(true)),
				findByEmployeeCode: jest.fn()
			} as unknown as jest.Mocked<EmployeeRepository>

			const settingsFinder = {
				findAsBoolean: jest.fn()
			} as unknown as jest.Mocked<SettingsFinder>

			const finder = new EmployeeSignatureFinder({ employeeRepository, settingsFinder })

			settingsFinder.findAsBoolean.mockResolvedValueOnce(true)
			const withPhone = await finder.run({ identifier: 'jdoe' })
			expect(settingsFinder.findAsBoolean).toHaveBeenCalledWith({
				key: AppSettingKeys.SECURITY.PUBLIC_SIGNATURE_INCLUDE_PHONE,
				fallback: true
			})
			expect(withPhone.numbers).toBe('+58 (0212)-555.1111 / +58 (0414)-555.2222')

			settingsFinder.findAsBoolean.mockResolvedValueOnce(false)
			const withoutPhone = await finder.run({ identifier: 'jdoe' })
			expect(withoutPhone.numbers).toBe('+58 (0212)-555.1111')
		})
	})
})
