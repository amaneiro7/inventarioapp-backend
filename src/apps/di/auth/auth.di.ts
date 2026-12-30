import { asClass, asFunction, type AwilixContainer } from 'awilix'
import { config } from '../../../Contexts/Shared/infrastructure/config'
import { TokenDenylistService } from '../../../Contexts/Auth/domain/service/TokenDenylistService'
import { UserLoginLocal } from '../../../Contexts/Auth/application/UserLoginLocal'
import { LocalAuthStrategy } from '../../../Contexts/Auth/infrastructure/passport/strategies/local.strategy'
import { JwtCookiesStrategy } from '../../../Contexts/Auth/infrastructure/passport/strategies/jwt-cookie.strategy'
import { PassportManager } from '../../../Contexts/Auth/infrastructure/passport'
import { AuthLoginController } from '../../controllers/auth/auth.login.controller'
import { JwtBearerStrategy } from '../../../Contexts/Auth/infrastructure/passport/strategies/jwt-bearer.strategy'
import { AuthLogoutController } from '../../controllers/auth/auth.logout.controller'
import { AuthRefreshTokenController } from '../../controllers/auth/auth.refreshtoken.controller'
import { AuthRefreshTokenUseCase } from '../../../Contexts/Auth/application/AuthRefhreshTokenUseCase'
import { AuthMePermissionsController } from '../../controllers/auth/auth.me.permissions.controller'
import { LdapActiveDirectoryService } from '../../../Contexts/Auth/infrastructure/activeDirectory/LdapActiveDirectoryService'
import { UserLoginLdap } from '../../../Contexts/Auth/application/UserLoginLdap'
import { LdapAuthStrategy } from '../../../Contexts/Auth/infrastructure/passport/strategies/ldap.statregy'
import { MockActiveDirectoryService } from '../../../Contexts/Auth/infrastructure/activeDirectory/MockAcriveDirectoryService'

export enum AuthDependencies {
	UserLoginLocal = 'userLoginLocal',
	UserLoginLdap = 'userLoginLdap',
	RefreshTokenUseCase = 'refreshTokenUseCase',
	AuthUseCase = 'authUseCase',
	PassportManager = 'passportManager',
	TokenDenylistService = 'tokenDenylistService',
	ActiveDirectoryService = 'activeDirectoryService',

	LocalStrategy = 'localStrategy',
	LdapStrategy = 'ldapStrategy',
	JwtCookiesStrategy = 'jwtCookiesStrategy',
	JwtBearerStrategy = 'jwtBearerStrategy',

	LoginController = 'authLoginController',
	LogoutController = 'authLogoutController',
	RefreshTokenController = 'authRefreshTokenController',
	AuthMePermissionsController = 'authMePermissionsController'
}

export const register = (container: AwilixContainer) => {
	container.register({
		// Application Use Cases: Transient (default) is correct.
		[AuthDependencies.UserLoginLocal]: asClass(UserLoginLocal).singleton(),
		[AuthDependencies.RefreshTokenUseCase]: asClass(AuthRefreshTokenUseCase),
		[AuthDependencies.ActiveDirectoryService]: asFunction(({ logger }) =>
			config.ldap.useRealLdap || config.isProd
				? new LdapActiveDirectoryService({ logger })
				: new MockActiveDirectoryService({ logger })
		).singleton(),
		[AuthDependencies.UserLoginLdap]: asClass(UserLoginLdap).singleton(),
		[AuthDependencies.LdapStrategy]: asClass(LdapAuthStrategy).singleton(),

		// Infrastructure & Strategies: These are stateless and can be singletons for efficiency.
		[AuthDependencies.LocalStrategy]: asClass(LocalAuthStrategy).singleton(),
		[AuthDependencies.JwtCookiesStrategy]: asClass(JwtCookiesStrategy).singleton(),
		[AuthDependencies.JwtBearerStrategy]: asClass(JwtBearerStrategy).singleton(),
		[AuthDependencies.PassportManager]: asClass(PassportManager).singleton(),
		[AuthDependencies.TokenDenylistService]: asClass(TokenDenylistService).singleton(),

		// Controllers: Transient (default) is correct.
		[AuthDependencies.LoginController]: asClass(AuthLoginController),
		[AuthDependencies.LogoutController]: asClass(AuthLogoutController),
		[AuthDependencies.RefreshTokenController]: asClass(AuthRefreshTokenController),
		[AuthDependencies.AuthMePermissionsController]: asClass(AuthMePermissionsController)
	})
}
