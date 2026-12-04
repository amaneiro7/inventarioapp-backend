import { ActiveDirectoryUser, IActiveDirectoryService } from '../../domain/repository/IActiveDirectoryService'

export class MockActiveDirectoryService implements IActiveDirectoryService {
	private readonly devPassword = 'Dev12345.'

	async authenticate(username: string, password: string): Promise<ActiveDirectoryUser | null> {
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
