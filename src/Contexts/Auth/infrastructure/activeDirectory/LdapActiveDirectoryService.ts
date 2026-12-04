import { config } from '../../../Shared/infrastructure/config'
import type { ActiveDirectoryUser, IActiveDirectoryService } from '../../domain/repository/IActiveDirectoryService'

export class LdapActiveDirectoryService implements IActiveDirectoryService {
	async authenticate(username: string, password: string): Promise<ActiveDirectoryUser | null> {
		if (!config.ldap.url) {
			throw new Error('LDAP_URL no está configurado en las variables de entorno.')
		}
		// Aquí irá la implementación con activedirectory2 o ldapts usando username, password y config.ldap
		throw new Error(`LdapActiveDirectoryService aún no implementado para ${username} (${password ? '***' : ''})`)
	}
}
