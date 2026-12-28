/* eslint-disable no-console */
const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const dotenv = require('dotenv')
const { Client: PgClient } = require('pg')

function loadEnvFile() {
	const candidates = ['.env.development', '.env']
	for (const file of candidates) {
		const fullPath = path.resolve(process.cwd(), file)
		if (fs.existsSync(fullPath)) {
			dotenv.config({ path: fullPath, quiet: true })
			return file
		}
	}
	return null
}

function parseArgs(argv) {
	const options = {
		limit: 25,
		username: null,
		password: process.env.LLDAP_SEED_PASSWORD || 'Dev12345.',
		resetPasswords: false,
		container: 'lldap_dev',
		httpUrl: (process.env.LLDAP_HTTP_URL || 'http://127.0.0.1:17170').replace(/\/+$/, '')
	}

	for (const arg of argv) {
		if (arg === '--reset-passwords') {
			options.resetPasswords = true
		} else if (arg.startsWith('--limit=')) {
			const parsed = Number(arg.slice('--limit='.length))
			if (Number.isInteger(parsed) && parsed > 0) {
				options.limit = parsed
			} else {
				throw new Error(`Valor inválido para --limit: ${arg}`)
			}
		} else if (arg.startsWith('--username=')) {
			const value = arg.slice('--username='.length).trim().toLowerCase()
			if (!value) {
				throw new Error('El valor de --username no puede estar vacío.')
			}
			options.username = value
		} else if (arg.startsWith('--password=')) {
			const value = arg.slice('--password='.length)
			if (!value) {
				throw new Error('El valor de --password no puede estar vacío.')
			}
			options.password = value
		} else if (arg.startsWith('--container=')) {
			const value = arg.slice('--container='.length).trim()
			if (!value) {
				throw new Error('El valor de --container no puede estar vacío.')
			}
			options.container = value
		} else if (arg.startsWith('--http-url=')) {
			options.httpUrl = arg.slice('--http-url='.length).trim().replace(/\/+$/, '')
		} else {
			throw new Error(`Argumento no reconocido: ${arg}`)
		}
	}

	return options
}

async function fetchActiveEmployees(options) {
	const pgClient = new PgClient({
		host: process.env.POSTGRES_HOST || 'localhost',
		port: Number(process.env.POSTGRES_PORT || 5432),
		user: process.env.POSTGRES_USER || 'postgres',
		password: process.env.POSTGRES_PASSWORD || 'Man12345*',
		database: process.env.POSTGRES_DB || 'inventoryApp',
		ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false
	})

	await pgClient.connect()
	try {
		if (options.username) {
			const result = await pgClient.query(
				`SELECT user_name, name, last_name, email
				 FROM employees
				 WHERE is_still_working = true
				   AND LOWER(TRIM(user_name)) = $1
				 LIMIT 1`,
				[options.username]
			)
			return result.rows
		}

		const result = await pgClient.query(
			`SELECT user_name, name, last_name, email
			 FROM employees
			 WHERE is_still_working = true
			   AND user_name IS NOT NULL
			   AND TRIM(user_name) <> ''
			 ORDER BY user_name ASC
			 LIMIT $1`,
			[options.limit]
		)
		return result.rows
	} finally {
		await pgClient.end()
	}
}

async function loginLldap(httpUrl, adminPassword) {
	let response
	try {
		response = await fetch(`${httpUrl}/auth/simple/login`, {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ username: 'admin', password: adminPassword })
		})
	} catch (error) {
		throw new Error(
			`No se pudo conectar con LLDAP en ${httpUrl}. Asegúrate de levantarlo primero con: pnpm run ldap:up (${error.message})`
		)
	}

	if (!response.ok) {
		const body = await response.text().catch(() => '')
		throw new Error(`Error autenticando admin en LLDAP (HTTP ${response.status}): ${body}`)
	}

	const data = await response.json()
	if (!data?.token) {
		throw new Error('LLDAP no devolvió token de sesión para admin.')
	}
	return data.token
}

async function graphqlRequest(httpUrl, token, query, variables = {}) {
	const response = await fetch(`${httpUrl}/api/graphql`, {
		method: 'POST',
		headers: {
			'Content-Type': 'application/json',
			Authorization: `Bearer ${token}`
		},
		body: JSON.stringify({ query, variables })
	})

	if (!response.ok) {
		const body = await response.text().catch(() => '')
		throw new Error(`Error en GraphQL de LLDAP (HTTP ${response.status}): ${body}`)
	}

	const payload = await response.json()
	if (Array.isArray(payload.errors) && payload.errors.length > 0) {
		const message = payload.errors.map(err => err.message).join('; ')
		throw new Error(`GraphQL de LLDAP devolvió errores: ${message}`)
	}
	return payload.data
}

function setLldapUserPassword({ container, adminPassword, username, password }) {
	execFileSync(
		'docker',
		[
			'exec',
			container,
			'/app/lldap_set_password',
			'--base-url',
			'http://localhost:17170',
			'--admin-username',
			'admin',
			'--admin-password',
			adminPassword,
			'--username',
			username,
			'--password',
			password
		],
		{ stdio: 'pipe', encoding: 'utf8' }
	)
}

async function main() {
	const envFile = loadEnvFile()
	const options = parseArgs(process.argv.slice(2))
	const adminPassword = process.env.LLDAP_LDAP_USER_PASS || 'Admin12345.'

	console.log(`Env cargado: ${envFile || '(variables de entorno del sistema)'}`)
	const employees = await fetchActiveEmployees(options)

	if (employees.length === 0) {
		console.log('No se encontraron empleados activos para poblar en LLDAP.')
		return
	}

	const token = await loginLldap(options.httpUrl, adminPassword)
	const existingData = await graphqlRequest(options.httpUrl, token, 'query { users { id } }')
	const existingIds = new Set((existingData?.users || []).map(user => String(user.id).toLowerCase()))

	let createdCount = 0
	let passwordUpdatedCount = 0
	let skippedCount = 0

	const createUserMutation = `
		mutation CreateUser($user: CreateUserInput!) {
			createUser(user: $user) {
				id
				email
				displayName
			}
		}
	`

	for (const employee of employees) {
		const userName = String(employee.user_name || '')
			.trim()
			.toLowerCase()
		if (!userName) {
			skippedCount += 1
			continue
		}

		const firstName = String(employee.name || '').trim()
		const lastName = String(employee.last_name || '').trim()
		const displayName = [firstName, lastName].filter(Boolean).join(' ') || userName
		const email =
			String(employee.email || '')
				.trim()
				.toLowerCase() || `${userName}@bncenlinea.net`

		const exists = existingIds.has(userName)
		if (!exists) {
			await graphqlRequest(options.httpUrl, token, createUserMutation, {
				user: {
					id: userName,
					email,
					displayName,
					firstName,
					lastName
				}
			})
			setLldapUserPassword({
				container: options.container,
				adminPassword,
				username: userName,
				password: options.password
			})
			existingIds.add(userName)
			createdCount += 1
			console.log(`  [+] Creado en LLDAP: ${userName} (${email})`)
		} else if (options.resetPasswords) {
			setLldapUserPassword({
				container: options.container,
				adminPassword,
				username: userName,
				password: options.password
			})
			passwordUpdatedCount += 1
			console.log(`  [*] Contraseña actualizada: ${userName}`)
		} else {
			skippedCount += 1
		}
	}

	console.log('\nResumen de sincronización LLDAP:')
	console.log(`  - Empleados procesados: ${employees.length}`)
	console.log(`  - Creados:              ${createdCount}`)
	console.log(`  - Passwords reset:      ${passwordUpdatedCount}`)
	console.log(`  - Omitidos (existían):  ${skippedCount}`)
	console.log(`  - Password de prueba:   ${options.password}`)
	console.log(`  - Panel web LLDAP:      ${options.httpUrl} (admin)`)
}

main().catch(error => {
	console.error(`Error en seed-lldap: ${error.message}`)
	process.exit(1)
})
