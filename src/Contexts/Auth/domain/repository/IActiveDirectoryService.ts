export interface ActiveDirectoryUser {
	userName: string
	displayName?: string
	email?: string
	memberOf?: string[]
}

export interface IActiveDirectoryService {
	/**
	 * @description Autentica un usuario contra Active Directory con su usuario y contraseña de red.
	 * @returns {Promise<ActiveDirectoryUser | null>} Retorna los datos básicos del usuario de AD si las credenciales son válidas, o null si son incorrectas.
	 */
	authenticate(username: string, password: string): Promise<ActiveDirectoryUser | null>

	/**
	 * @description Verifica la conectividad con el servidor LDAP/Active Directory al arrancar la aplicación.
	 */
	checkConnection?(): Promise<boolean>
}
