import { Strategy as LocalStrategy, type IStrategyOptionsWithRequest } from 'passport-local'
import { getClientIp } from '../../../../Shared/infrastructure/utils/getClientIp';
import type { UserLoginLdap } from '../../../application/UserLoginLdap'

export class LdapAuthStrategy extends LocalStrategy {
	private readonly userLoginLdap: UserLoginLdap

	constructor({ userLoginLdap }: { userLoginLdap: UserLoginLdap }) {
		const options: IStrategyOptionsWithRequest = {
			usernameField: 'userNameOrEmail',
			passwordField: 'password',
			passReqToCallback: true
		}

		super(options, async (req, userNameOrEmail, password, done) => {
			try {
				const currentIp = getClientIp(req)
				const user = await this.userLoginLdap.run({ userNameOrEmail, password, currentIp })
				done(null, user)
			} catch (error) {
				done(error, false)
			}
		})
		this.userLoginLdap = userLoginLdap
	}
}
