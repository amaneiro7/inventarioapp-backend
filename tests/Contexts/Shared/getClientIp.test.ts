import type { Request } from 'express'
import { getClientIp } from '../../../src/Contexts/Shared/infrastructure/utils/getClientIp'

function buildMockRequest(overrides: Partial<Request> = {}, trustProxy: unknown = 1): Request {
	return {
		headers: {},
		ip: undefined,
		socket: {} as Request['socket'],
		app: {
			get: jest.fn((key: string) => (key === 'trust proxy' ? trustProxy : undefined))
		} as unknown as Request['app'],
		...overrides
	} as unknown as Request
}

describe('getClientIp', () => {
	it('should return the first normalized IPv4 from x-forwarded-for when multiple proxies are chained', () => {
		const req = buildMockRequest({
			headers: {
				'x-forwarded-for': '::ffff:10.235.1.50, 172.18.0.1',
				'x-real-ip': '172.18.0.1'
			},
			ip: '::ffff:172.18.0.1'
		})

		expect(getClientIp(req)).toBe('10.235.1.50')
	})

	it('should handle array x-forwarded-for headers and strip optional IPv4 ports', () => {
		const req = buildMockRequest({
			headers: {
				'x-forwarded-for': ['unknown, 10.235.2.15:54321', '172.18.0.1']
			}
		})

		expect(getClientIp(req)).toBe('10.235.2.15')
	})

	it('should fall back to x-real-ip and normalize ::ffff: prefix', () => {
		const req = buildMockRequest({
			headers: {
				'x-real-ip': '::ffff:10.235.3.20'
			},
			ip: '::ffff:172.18.0.1'
		})

		expect(getClientIp(req)).toBe('10.235.3.20')
	})

	it('should ignore proxy headers when Express trust proxy is disabled (false)', () => {
		const req = buildMockRequest(
			{
				headers: {
					'x-forwarded-for': '203.0.113.10',
					'x-real-ip': '203.0.113.10'
				},
				ip: '::ffff:10.235.1.80',
				socket: { remoteAddress: '::ffff:10.235.1.80' } as Request['socket']
			},
			false
		)

		expect(getClientIp(req)).toBe('10.235.1.80')
	})

	it('should fall back to socket.remoteAddress and strip ::ffff: prefix when req.ip is absent', () => {
		const req = buildMockRequest({
			ip: undefined,
			socket: { remoteAddress: '::ffff:192.168.1.25' } as Request['socket']
		})

		expect(getClientIp(req)).toBe('192.168.1.25')
	})
})
