import { createHash } from 'node:crypto'
import { type CacheRepository } from '../../../Shared/domain/CacheRepository'

/**
 * @class TokenDenylistService
 * @description Manages a denylist for JWTs to handle token revocation, such as on logout or
 * when a refresh token is rotated. It hashes tokens with SHA-256 so raw JWTs are never stored
 * as Redis keys.
 */
export class TokenDenylistService {
	private readonly prefix = 'denylist:'

	private readonly cacheRepository: CacheRepository
	constructor({ cacheRepository }: { cacheRepository: CacheRepository }) {
		this.cacheRepository = cacheRepository
	}

	private buildKey(token: string): string {
		const hash = createHash('sha256').update(token).digest('hex')
		return `${this.prefix}${hash}`
	}

	/**
	 * @method addToDenylist
	 * @description Adds a hashed token to the denylist with a specified expiration time.
	 * @param {string} token - The JWT to invalidate.
	 * @param {number} expiresIn - The time in seconds until the token naturally expires.
	 * @returns {Promise<void>}
	 */
	async addToDenylist(token: string, expiresIn: number): Promise<void> {
		if (!token || !Number.isFinite(expiresIn) || expiresIn <= 0) {
			return
		}
		await this.cacheRepository.set(this.buildKey(token), 'true', Math.ceil(expiresIn))
	}

	/**
	 * @method isDenylisted
	 * @description Checks if a token is in the denylist.
	 * @param {string} token - The JWT to verify.
	 * @returns {Promise<boolean>} A promise that resolves to `true` if the token is denylisted, `false` otherwise.
	 */
	async isDenylisted(token: string): Promise<boolean> {
		if (!token) {
			return false
		}
		const result = await this.cacheRepository.get(this.buildKey(token))
		return result === 'true'
	}
}
