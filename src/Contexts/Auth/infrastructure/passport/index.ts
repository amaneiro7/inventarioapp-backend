import passport, { type PassportStatic } from 'passport'
import { StrategyOptions } from './strategy-options'
import type { LocalAuthStrategy } from './strategies/local.strategy'
import type { JwtCookiesStrategy } from './strategies/jwt-cookie.strategy'
import type { JwtBearerStrategy } from './strategies/jwt-bearer.strategy'
import type { LdapAuthStrategy } from './strategies/ldap.statregy'

/**
 * @class PassportManager
 * @description Manages the initialization and configuration of Passport.js strategies.
 * This class is responsible for integrating the local, JWT cookie, and JWT bearer strategies
 * into the Passport instance, making them available for use in the application's authentication middleware.
 */
export class PassportManager {
	private readonly localStrategy: LocalAuthStrategy
	private readonly ldapStrategy: LdapAuthStrategy
	private readonly jwtCookiesStrategy: JwtCookiesStrategy
	private readonly jwtBearerStrategy: JwtBearerStrategy
	constructor({
		jwtBearerStrategy,
		jwtCookiesStrategy,
		localStrategy,
		ldapStrategy
	}: {
		localStrategy: LocalAuthStrategy
		ldapStrategy: LdapAuthStrategy
		jwtCookiesStrategy: JwtCookiesStrategy
		jwtBearerStrategy: JwtBearerStrategy
	}) {
		this.localStrategy = localStrategy
		this.ldapStrategy = ldapStrategy
		this.jwtCookiesStrategy = jwtCookiesStrategy
		this.jwtBearerStrategy = jwtBearerStrategy
	}

	/**
	 * @method initialize
	 * @description Initializes and configures the Passport strategies.
	 * @returns {Promise<PassportStatic>} A promise that resolves to the configured Passport instance.
	 */
	public async initialize(): Promise<PassportStatic> {
		passport.use(StrategyOptions.LOCAL, this.localStrategy)
		passport.use(StrategyOptions.LDAP, this.ldapStrategy)
		passport.use(StrategyOptions.JWTCOOKIE, this.jwtCookiesStrategy)
		passport.use(StrategyOptions.JWTBEARER, this.jwtBearerStrategy)

		return passport
	}
}
