import { createHash } from 'node:crypto'
import { config } from '../../../Shared/infrastructure/config'
import { type CacheRepository } from '../../../Shared/domain/CacheRepository'
import { type Logger } from '../../../Shared/domain/Logger'

/**
 * @class TokenDenylistService
 * @description Manages a denylist for JWTs and per-user session revocation timestamps.
 * Tokens are hashed with SHA-256 so raw JWTs are never stored as Redis keys.
 * All keys share the `denylist:` prefix so `CacheClearer` preserves them automatically.
 */
export class TokenDenylistService {
	private readonly prefix = 'denylist:'
	private readonly userPrefix = 'denylist:user:'
	private readonly cacheRepository: CacheRepository
	private readonly logger?: Logger
	private readonly failClosed: boolean

	constructor(
		{
			cacheRepository,
			logger
		}: {
			cacheRepository: CacheRepository
			logger?: Logger
		},
		options?: { failClosed?: boolean }
	) {
		this.cacheRepository = cacheRepository
		this.logger = logger
		this.failClosed = options?.failClosed ?? config.denylistFailClosed
	}

	private buildKey(token: string): string {
		const hash = createHash('sha256').update(token).digest('hex')
		return `${this.prefix}${hash}`
	}

	private buildUserKey(userId: string): string {
		return `${this.userPrefix}${userId}`
	}

	private handleUnavailableStore(context: string): boolean {
		this.logger?.error(
			`[TokenDenylistService] Redis no disponible al consultar ${context} (failClosed=${String(this.failClosed)}).`
		)
		return this.failClosed
	}

	/**
	 * @method addToDenylist
	 * @description Adds a hashed token to the denylist with a specified expiration time.
	 */
	async addToDenylist(token: string, expiresIn: number): Promise<void> {
		if (!token || !Number.isFinite(expiresIn) || expiresIn <= 0) {
			return
		}
		await this.cacheRepository.set(this.buildKey(token), 'true', Math.ceil(expiresIn))
	}

	/**
	 * @method isDenylisted
	 * @description Checks if a specific token is in the denylist.
	 */
	async isDenylisted(token: string): Promise<boolean> {
		if (!token) {
			return false
		}
		if (this.cacheRepository.isReady?.() === false) {
			return this.handleUnavailableStore('token denylist')
		}
		try {
			const result = await this.cacheRepository.get(this.buildKey(token))
			return result === 'true'
		} catch (error) {
			this.logger?.error(`[TokenDenylistService] Error consultando token denylist: ${String(error)}`)
			return this.failClosed
		}
	}

	/**
	 * @method revokeUserSessions
	 * @description Revokes all JWTs for a user issued at or before the current Unix second.
	 */
	async revokeUserSessions(userId: string, ttlSeconds?: number): Promise<void> {
		if (!userId) {
			return
		}
		const defaultTtl = Math.max(60 * 60 * 24 * config.refreshTokenExpiresIn, config.accessTokenExpiresIn * 60)
		const effectiveTtl =
			typeof ttlSeconds === 'number' && Number.isFinite(ttlSeconds) && ttlSeconds > 0
				? Math.ceil(ttlSeconds)
				: defaultTtl
		const revokedAt = String(Math.floor(Date.now() / 1000))
		await this.cacheRepository.set(this.buildUserKey(userId), revokedAt, effectiveTtl)
	}

	/**
	 * @method isUserSessionRevoked
	 * @description Returns true when a user has a global revocation marker >= the token's `iat`.
	 */
	async isUserSessionRevoked(userId: string, tokenIatSeconds?: number): Promise<boolean> {
		if (!userId) {
			return false
		}
		if (this.cacheRepository.isReady?.() === false) {
			return this.handleUnavailableStore(`user session revocation (${userId})`)
		}
		try {
			const raw = await this.cacheRepository.get(this.buildUserKey(userId))
			if (!raw) {
				return false
			}
			const revokedAt = Number(raw)
			if (!Number.isFinite(revokedAt)) {
				return false
			}
			if (typeof tokenIatSeconds !== 'number' || !Number.isFinite(tokenIatSeconds)) {
				return true
			}
			return Math.floor(tokenIatSeconds) <= revokedAt
		} catch (error) {
			this.logger?.error(`[TokenDenylistService] Error consultando revocación de usuario: ${String(error)}`)
			return this.failClosed
		}
	}
}
