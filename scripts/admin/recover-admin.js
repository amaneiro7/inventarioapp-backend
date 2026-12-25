'use strict'

const dotenv = require('dotenv')
const { Client } = require('pg')

const envMap = {
	production: '.env.prod',
	development: '.env.development',
	e2e: '.env.e2e'
}

const nodeEnv = process.env.NODE_ENV || 'development'
if (envMap[nodeEnv]) {
	dotenv.config({ path: envMap[nodeEnv], quiet: true })
} else {
	dotenv.config({ quiet: true })
}

async function main() {
	const args = process.argv.slice(2).filter(arg => arg !== '--')
	const resetPassword = args.includes('--reset-password')
	const userName = args.find(arg => !arg.startsWith('--'))

	if (!userName) {
		console.error('Uso: node scripts/admin/recover-admin.js <userName> [--reset-password]')
		process.exit(1)
	}

	const client = new Client({
		user: process.env.POSTGRES_USER || 'postgres',
		password: process.env.POSTGRES_PASSWORD,
		host: process.env.POSTGRES_HOST || 'localhost',
		port: Number(process.env.POSTGRES_PORT || 5432),
		database: process.env.POSTGRES_DB || 'inventoryApp',
		ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: true } : false
	})

	await client.connect()
	try {
		await client.query('BEGIN')

		const { rows } = await client.query(
			`
			SELECT u.id AS user_id, u.role_id, u.status, u.user_type, e.id AS employee_id, e.user_name, e.is_still_working
			FROM users u
			INNER JOIN employees e ON e.id = u.employee_id
			WHERE LOWER(e.user_name) = LOWER($1)
			LIMIT 1
			`,
			[userName.trim()]
		)

		if (rows.length === 0) {
			throw new Error(`No se encontró una cuenta de usuario asociada a '${userName}'.`)
		}

		const target = rows[0]
		if (Number(target.role_id) !== 1) {
			throw new Error(
				`Seguridad: '${target.user_name}' no tiene rol Admin (role_id=${target.role_id}). Este script solo recupera cuentas Admin.`
			)
		}

		await client.query('UPDATE employees SET is_still_working = true, updated_at = NOW() WHERE id = $1', [
			target.employee_id
		])

		if (resetPassword) {
			const settingRes = await client.query(
				"SELECT value FROM settings WHERE key = 'DEFAULT_PASSWORD_HASH' LIMIT 1"
			)
			if (settingRes.rows.length === 0 || !settingRes.rows[0].value) {
				throw new Error('No se encontró DEFAULT_PASSWORD_HASH en la tabla settings.')
			}
			const defaultHash = settingRes.rows[0].value
			await client.query(
				`
				UPDATE users
				SET status = 'ACTIVE',
				    failed_attemps = 0,
				    lockout_until = NULL,
				    password = $2,
				    password_change_at = NULL,
				    deleted_at = NULL,
				    updated_at = NOW()
				WHERE id = $1
				`,
				[target.user_id, defaultHash]
			)
			console.log(
				`OK: Cuenta Admin '${target.user_name}' (${target.user_id}) reactivada, desbloqueada y contraseña restablecida al hash por defecto (se pedirá cambio al iniciar sesión).`
			)
		} else {
			await client.query(
				`
				UPDATE users
				SET status = 'ACTIVE',
				    failed_attemps = 0,
				    lockout_until = NULL,
				    deleted_at = NULL,
				    updated_at = NOW()
				WHERE id = $1
				`,
				[target.user_id]
			)
			console.log(
				`OK: Cuenta Admin '${target.user_name}' (${target.user_id}) reactivada y desbloqueada (contraseña sin cambios).`
			)
		}

		await client.query('COMMIT')
		console.log(
			'NOTA: Limpia la caché de Redis para "users:*" y "employees:*" si el cambio no se refleja de inmediato.'
		)
	} catch (error) {
		await client.query('ROLLBACK')
		console.error(`ERROR: ${error instanceof Error ? error.message : String(error)}`)
		process.exitCode = 1
	} finally {
		await client.end()
	}
}

void main()
