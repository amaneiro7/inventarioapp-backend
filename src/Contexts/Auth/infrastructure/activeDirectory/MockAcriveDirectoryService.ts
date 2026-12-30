import { config } from '../../../Shared/infrastructure/config'
import { type Logger } from '../../../Shared/domain/Logger'
import { type ActiveDirectoryUser, type IActiveDirectoryService } from '../../domain/repository/IActiveDirectoryService'

export class MockActiveDirectoryService implements IActiveDirectoryService {
	private readonly devPassword = 'Dev12345.'
	private readonly logger?: Logger

	constructor({ logger }: { logger?: Logger } = {}) {
		this.logger = logger
	}

	async authenticate(username: string, password: string): Promise<ActiveDirectoryUser | null> {
		if (config.isProd) {
			this.logger?.error(
				'[MockActiveDirectoryService] Bloqueado intento de autenticación mock en entorno de producción.'
			)
			return null
		}

		const cleanUser = username.trim().toLowerCase()

		if (password === this.devPassword || password === 'Man12345.') {
			return {
				userName: cleanUser,
				displayName: `Usuario Simulado (${cleanUser})`,
				email: `${cleanUser}@bncenlinea.net`
			}
		}

		return null
	}
}
