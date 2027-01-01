/* eslint-disable no-console */
/**
 * Seeder standalone e idempotente de datos DEMO / PORTAFOLIO (100% ficticios — NovaTech Demo Corp).
 * NO reside en Sequelize/seeders/ para evitar ejecutarse accidentalmente con `pnpm seed:all`.
 *
 * Uso:
 *   $env:POSTGRES_DB="inventory_demo"
 *   pnpm run demo:seed
 */
const fs = require('node:fs')
const path = require('node:path')
const dotenv = require('dotenv')
const bcrypt = require('bcryptjs')
const { Client } = require('pg')

function loadEnvFile() {
	const envName = process.env.NODE_ENV || 'development'
	const candidates = envName === 'production' ? ['.env.prod', '.env'] : ['.env.development', '.env']
	for (const file of candidates) {
		const fullPath = path.resolve(process.cwd(), file)
		if (fs.existsSync(fullPath)) {
			dotenv.config({ path: fullPath, quiet: true })
			return file
		}
	}
	return null
}

const IDS = {
	// AccessControl
	permDevicesReadList: '10000000-0000-4000-8000-000000000001',
	permDevicesRead: '10000000-0000-4000-8000-000000000002',
	permEmployeesReadList: '10000000-0000-4000-8000-000000000003',
	permLocationsReadList: '10000000-0000-4000-8000-000000000004',
	permSoftwareReadList: '10000000-0000-4000-8000-000000000005',
	permTicketsCreate: '10000000-0000-4000-8000-000000000006',
	permTicketsReadOwn: '10000000-0000-4000-8000-000000000007',
	permTicketsReadQueue: '10000000-0000-4000-8000-000000000008',
	permTicketsUpdate: '10000000-0000-4000-8000-000000000009',
	permTodosReadList: '10000000-0000-4000-8000-000000000010',
	permTodosCreate: '10000000-0000-4000-8000-000000000011',
	permPortalCatalog: '10000000-0000-4000-8000-000000000012',
	groupSupport: '11000000-0000-4000-8000-000000000001',
	groupPortal: '11000000-0000-4000-8000-000000000002',
	policySupport: '12000000-0000-4000-8000-000000000001',
	policyPortal: '12000000-0000-4000-8000-000000000002',

	// Geography
	cityCaracas: '20000000-0000-4000-8000-000000000001',
	cityValencia: '20000000-0000-4000-8000-000000000002',
	siteHq: '21000000-0000-4000-8000-000000000001',
	siteBranch: '21000000-0000-4000-8000-000000000002',
	locItFloor: '22000000-0000-4000-8000-000000000001',
	locWarehouse: '22000000-0000-4000-8000-000000000002',
	locBranchNorth: '22000000-0000-4000-8000-000000000003',
	ispFiberNet: '23000000-0000-4000-8000-000000000001',
	ispSkyLink: '23000000-0000-4000-8000-000000000002',

	// Organization & People
	unidadVpTech: '30000000-0000-4000-8000-000000000001',
	unidadSupport: '30000000-0000-4000-8000-000000000002',
	unidadSecurity: '30000000-0000-4000-8000-000000000003',
	unidadOps: '30000000-0000-4000-8000-000000000004',
	cargoAdmin: '31000000-0000-4000-8000-000000000001',
	cargoSupport: '31000000-0000-4000-8000-000000000002',
	cargoAnalyst: '31000000-0000-4000-8000-000000000003',
	empAdmin: '32000000-0000-4000-8000-000000000001',
	empSupport: '32000000-0000-4000-8000-000000000002',
	empPortal: '32000000-0000-4000-8000-000000000003',
	empBranch: '32000000-0000-4000-8000-000000000004',
	userAdmin: '33000000-0000-4000-8000-000000000001',
	userSupport: '33000000-0000-4000-8000-000000000002',
	userPortal: '33000000-0000-4000-8000-000000000003',

	// Hardware
	brandDell: '40000000-0000-4000-8000-000000000001',
	brandLenovo: '40000000-0000-4000-8000-000000000002',
	procI7: '41000000-0000-4000-8000-000000000001',
	procI5: '41000000-0000-4000-8000-000000000002',
	modelOptiplex: '42000000-0000-4000-8000-000000000001',
	modelThinkpad: '42000000-0000-4000-8000-000000000002',
	modelMonitor: '42000000-0000-4000-8000-000000000003',
	devPcAdmin: '43000000-0000-4000-8000-000000000001',
	devLaptopSupport: '43000000-0000-4000-8000-000000000002',
	devPcUnprotected: '43000000-0000-4000-8000-000000000003',
	devMonitorAdmin: '43000000-0000-4000-8000-000000000004',
	devPcStock: '43000000-0000-4000-8000-000000000005',

	// Software
	swAntivirus: '50000000-0000-4000-8000-000000000001',
	swOffice: '50000000-0000-4000-8000-000000000002',
	licAntivirus: '51000000-0000-4000-8000-000000000001',
	licOffice: '51000000-0000-4000-8000-000000000002',
	asgAv1: '52000000-0000-4000-8000-000000000001',
	asgAv2: '52000000-0000-4000-8000-000000000002',
	asgOffice1: '52000000-0000-4000-8000-000000000003',

	// Knowledge Base
	manualVpn: '60000000-0000-4000-8000-000000000001',
	manualAv: '60000000-0000-4000-8000-000000000002',
	kePrintSpooler: '61000000-0000-4000-8000-000000000001',
	keWifiDrop: '61000000-0000-4000-8000-000000000002',

	// Tickets
	tAreaIt: '70000000-0000-4000-8000-000000000001',
	tCatWorkstation: '71000000-0000-4000-8000-000000000001',
	tTplSoftware: '72000000-0000-4000-8000-000000000001',
	tTplIncident: '72000000-0000-4000-8000-000000000002',
	ticket1: '73000000-0000-4000-8000-000000000001',
	ticket2: '73000000-0000-4000-8000-000000000002',

	// Tasks (To-Do)
	taskTeam: '80000000-0000-4000-8000-000000000001',
	taskAssigned: '80000000-0000-4000-8000-000000000002'
}

async function main() {
	const envFile = loadEnvFile()
	const args = new Set(process.argv.slice(2))
	const dbName = process.env.POSTGRES_DB || 'inventoryApp'
	const isProdEnv = process.env.NODE_ENV === 'production' || dbName.toLowerCase().includes('prod')

	if (isProdEnv && !(args.has('--allow-prod-demo') && args.has('--confirm-demo'))) {
		console.error(
			`ABORTADO: Se detectó entorno/BD de producción (NODE_ENV=${process.env.NODE_ENV || 'dev'}, POSTGRES_DB=${dbName}).`
		)
		console.error('Este script inserta datos ficticios de portafolio y nunca debe ejecutarse en producción.')
		process.exit(1)
	}

	const client = new Client({
		host: process.env.POSTGRES_HOST || '127.0.0.1',
		port: Number(process.env.POSTGRES_PORT || 5432),
		user: process.env.POSTGRES_USER || 'postgres',
		password: process.env.POSTGRES_PASSWORD || '',
		database: dbName,
		ssl: process.env.POSTGRES_SSL === 'true' ? { rejectUnauthorized: false } : false
	})

	await client.connect()
	console.log(`Conectado a '${dbName}' (env: ${envFile || 'sistema'}). Poblando datos demo idempotentes...`)

	const now = new Date()
	const inOneHour = new Date(now.getTime() + 60 * 60 * 1000)
	const inOneDay = new Date(now.getTime() + 24 * 60 * 60 * 1000)
	const nextYear = new Date(now.getTime() + 365 * 24 * 60 * 60 * 1000)

	const adminHash = bcrypt.hashSync('DemoAdmin2027!', 10)
	const staffHash = bcrypt.hashSync('DemoStaff2027!', 10)
	const portalHash = bcrypt.hashSync('DemoPortal2027!', 10)

	try {
		await client.query('BEGIN')

		// 1. Roles
		await client.query(
			`INSERT INTO role (id, name) VALUES (1, 'Admin'), (2, 'Estandar'), (8, 'Portal')
			 ON CONFLICT (id) DO NOTHING`
		)

		// 2. Permissions, Groups, Policies
		const perms = [
			[IDS.permDevicesReadList, 'devices:read-list', 'Listar equipos'],
			[IDS.permDevicesRead, 'devices:read', 'Ver detalle de equipo'],
			[IDS.permEmployeesReadList, 'employees:read-list', 'Listar empleados'],
			[IDS.permLocationsReadList, 'locations:read-list', 'Listar ubicaciones'],
			[IDS.permSoftwareReadList, 'software:read-list', 'Listar software'],
			[IDS.permTicketsCreate, 'tickets:create', 'Crear tickets'],
			[IDS.permTicketsReadOwn, 'tickets:read-own', 'Ver mis tickets'],
			[IDS.permTicketsReadQueue, 'tickets:read-queue', 'Ver cola de tickets'],
			[IDS.permTicketsUpdate, 'tickets:update', 'Actualizar tickets'],
			[IDS.permTodosReadList, 'todos:read-list', 'Listar tareas'],
			[IDS.permTodosCreate, 'todos:create', 'Crear tareas'],
			[IDS.permPortalCatalog, 'ticket-catalog:read-portal', 'Ver catálogo portal']
		]
		for (const [id, name, description] of perms) {
			await client.query(
				`INSERT INTO permissions (id, name, description, created_at, updated_at)
				 VALUES ($1, $2, $3, $4, $4)
				 ON CONFLICT DO NOTHING`,
				[id, name, description, now]
			)
		}

		// Map existing permission IDs by name in case DB already had migrations/seeders
		const permRows = await client.query(`SELECT id, name FROM permissions`)
		const permIdByName = new Map(permRows.rows.map(r => [r.name, r.id]))

		await client.query(
			`INSERT INTO permission_groups (id, name, description, version, created_at, updated_at)
			 VALUES
			   ($1, 'Demo Soporte TI', 'Permisos demo para equipo de soporte', 0, $3, $3),
			   ($2, 'Demo Portal Empleados', 'Permisos demo para usuarios de portal', 0, $3, $3)
			 ON CONFLICT DO NOTHING`,
			[IDS.groupSupport, IDS.groupPortal, now]
		)

		const supportPermNames = [
			'devices:read-list',
			'devices:read',
			'employees:read-list',
			'locations:read-list',
			'software:read-list',
			'tickets:create',
			'tickets:read-own',
			'tickets:read-queue',
			'tickets:update',
			'todos:read-list',
			'todos:create',
			'ticket-catalog:read-portal'
		]
		for (const name of supportPermNames) {
			const pid = permIdByName.get(name)
			if (pid) {
				await client.query(
					`INSERT INTO asignacion_permiso_grupo (permission_group_id, permission_id, created_at, updated_at)
					 VALUES ($1, $2, $3, $3) ON CONFLICT DO NOTHING`,
					[IDS.groupSupport, pid, now]
				)
			}
		}
		for (const name of ['tickets:create', 'tickets:read-own', 'ticket-catalog:read-portal']) {
			const pid = permIdByName.get(name)
			if (pid) {
				await client.query(
					`INSERT INTO asignacion_permiso_grupo (permission_group_id, permission_id, created_at, updated_at)
					 VALUES ($1, $2, $3, $3) ON CONFLICT DO NOTHING`,
					[IDS.groupPortal, pid, now]
				)
			}
		}

		// 3. Settings
		const settings = [
			[
				'ALLOWED_EMAIL_DOMAINS',
				'["novatech.demo"]',
				'array',
				'Dominios de correo permitidos',
				'Dominios aceptados en demo',
				'security',
				true,
				false
			],
			[
				'DEFAULT_PASSWORD_HASH',
				staffHash,
				'string',
				'Contraseña por defecto',
				'Hash por defecto demo',
				'security',
				false,
				true
			],
			[
				'PUBLIC_SIGNATURE_INCLUDE_PHONE',
				'true',
				'boolean',
				'Incluir teléfonos en firma pública',
				'Flag demo para directorio telefónico interno',
				'security',
				true,
				false
			],
			[
				'SECURITY_ANTIVIRUS_ALERT_ENABLED',
				'true',
				'boolean',
				'Activar Alertas Automáticas de Antivirus',
				'Genera tarea automática para equipos sin antivirus',
				'security_compliance',
				true,
				false
			],
			[
				'SECURITY_ANTIVIRUS_UNIDAD_ID',
				IDS.unidadSecurity,
				'string',
				'Unidad Organizativa de Seguridad',
				'Unidad destino para tareas de antivirus',
				'security_compliance',
				true,
				false
			],
			[
				'SECURITY_ANTIVIRUS_SOFTWARE_ID',
				IDS.swAntivirus,
				'string',
				'Software Antivirus Corporativo Objetivo',
				'Antivirus requerido en endpoints',
				'security_compliance',
				true,
				false
			]
		]
		for (const row of settings) {
			await client.query(
				`INSERT INTO settings (key, value, type, name, description, "group", is_editable, is_protected)
				 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
				 ON CONFLICT (key) DO NOTHING`,
				row
			)
		}

		// 4. Geography & Locations
		await client.query(
			`INSERT INTO administrative_regions (id, name) VALUES ('DEMO-AR1', 'Central Demo'), ('DEMO-AR2', 'Occidente Demo')
			 ON CONFLICT DO NOTHING`
		)
		const ar1Row = (
			await client.query(
				`SELECT id FROM administrative_regions WHERE id = 'DEMO-AR1' OR name = 'Central Demo' LIMIT 1`
			)
		).rows[0]
		const ar2Row = (
			await client.query(
				`SELECT id FROM administrative_regions WHERE id = 'DEMO-AR2' OR name = 'Occidente Demo' LIMIT 1`
			)
		).rows[0]

		await client.query(
			`INSERT INTO regions (id, name, administrative_region_id)
			 VALUES ('DEMO-R1', 'Metropolitana Demo', $1), ('DEMO-R2', 'Centro-Occidente Demo', $2)
			 ON CONFLICT DO NOTHING`,
			[ar1Row.id, ar2Row.id]
		)
		const r1Row = (
			await client.query(`SELECT id FROM regions WHERE id = 'DEMO-R1' OR name = 'Metropolitana Demo' LIMIT 1`)
		).rows[0]
		const r2Row = (
			await client.query(`SELECT id FROM regions WHERE id = 'DEMO-R2' OR name = 'Centro-Occidente Demo' LIMIT 1`)
		).rows[0]

		await client.query(
			`INSERT INTO states (id, region_id, name)
			 VALUES ('DEMO-S1', $1, 'Distrito Demo'), ('DEMO-S2', $2, 'Carabobo Demo')
			 ON CONFLICT DO NOTHING`,
			[r1Row.id, r2Row.id]
		)
		const s1Row = (
			await client.query(`SELECT id FROM states WHERE id = 'DEMO-S1' OR name = 'Distrito Demo' LIMIT 1`)
		).rows[0]
		const s2Row = (
			await client.query(`SELECT id FROM states WHERE id = 'DEMO-S2' OR name = 'Carabobo Demo' LIMIT 1`)
		).rows[0]

		await client.query(
			`INSERT INTO cities (id, state_id, name)
			 VALUES ($1, $3, 'Ciudad Central'), ($2, $4, 'Puerto Norte')
			 ON CONFLICT DO NOTHING`,
			[IDS.cityCaracas, IDS.cityValencia, s1Row.id, s2Row.id]
		)
		await client.query(
			`INSERT INTO type_of_sites (id, name) VALUES ('1', 'Sede Administrativa'), ('2', 'Sucursal')
			 ON CONFLICT DO NOTHING`
		)
		await client.query(
			`INSERT INTO location_status (id, name) VALUES ('1', 'Operativa'), ('2', 'Cierre Temporal'), ('3', 'Cerrada')
			 ON CONFLICT DO NOTHING`
		)
		await client.query(
			`INSERT INTO isp_links (id, name, created_at, updated_at)
			 VALUES ($1, 'FiberNet Demo', $3, $3), ($2, 'SkyLink Backup', $3, $3)
			 ON CONFLICT DO NOTHING`,
			[IDS.ispFiberNet, IDS.ispSkyLink, now]
		)
		await client.query(
			`INSERT INTO sites (id, city_id, address, name, latitude, longitude)
			 VALUES
			   ($1, $3, 'Av. Innovación 100, Torre NovaTech', 'Torre NovaTech HQ', 10.491016, -66.902061),
			   ($2, $4, 'Calle Comercio 45, Local B', 'Sucursal Norte', 10.162020, -68.007650)
			 ON CONFLICT DO NOTHING`,
			[IDS.siteHq, IDS.siteBranch, IDS.cityCaracas, IDS.cityValencia]
		)
		await client.query(
			`INSERT INTO locations (id, type_of_site_id, site_id, name, subnet, location_status_id, version, created_at, updated_at)
			 VALUES
			   ($1, '1', $4, 'HQ Piso 4 - TI', '10.10.4.0/24', '1', 0, $6, $6),
			   ($2, '1', $4, 'HQ Almacén Tecnología', '10.10.9.0/24', '1', 0, $6, $6),
			   ($3, '2', $5, 'Sucursal Norte (101)', '10.20.1.0/24', '1', 0, $6, $6)
			 ON CONFLICT DO NOTHING`,
			[IDS.locItFloor, IDS.locWarehouse, IDS.locBranchNorth, IDS.siteHq, IDS.siteBranch, now]
		)
		await client.query(
			`INSERT INTO location_isp_link (location_id, isp_link_id, created_at, updated_at)
			 VALUES ($1, $2, $4, $4), ($1, $3, $4, $4)
			 ON CONFLICT DO NOTHING`,
			[IDS.locBranchNorth, IDS.ispFiberNet, IDS.ispSkyLink, now]
		)

		// 5. Organization, Employees & Users
		await client.query(
			`INSERT INTO unidades (id, name, level, codigo_interno, is_unit_active, parent_id, version, created_at, updated_at)
			 VALUES
			   ($1, 'VP Tecnología Demo', 1, 'VPT', true, NULL, 0, $5, $5),
			   ($2, 'Soporte Técnico Demo', 2, 'SOP', true, $1, 0, $5, $5),
			   ($3, 'Seguridad Informática Demo', 2, 'SEG', true, $1, 0, $5, $5),
			   ($4, 'Operaciones Comerciales Demo', 1, 'OPS', true, NULL, 0, $5, $5)
			 ON CONFLICT DO NOTHING`,
			[IDS.unidadVpTech, IDS.unidadSupport, IDS.unidadSecurity, IDS.unidadOps, now]
		)
		await client.query(
			`INSERT INTO cargos (id, name, version, created_at, updated_at)
			 VALUES
			   ($1, 'Administrador de Plataforma', 0, $4, $4),
			   ($2, 'Especialista de Soporte', 0, $4, $4),
			   ($3, 'Analista Comercial', 0, $4, $4)
			 ON CONFLICT DO NOTHING`,
			[IDS.cargoAdmin, IDS.cargoSupport, IDS.cargoAnalyst, now]
		)
		await client.query(
			`INSERT INTO cargo_unidad (unidad_id, cargo_id, created_at, updated_at)
			 VALUES ($1, $4, $6, $6), ($2, $5, $6, $6), ($3, $6_id, $6, $6)
			 ON CONFLICT DO NOTHING`.replace('$6_id', '$7'),
			[
				IDS.unidadVpTech,
				IDS.unidadSupport,
				IDS.unidadOps,
				IDS.cargoAdmin,
				IDS.cargoSupport,
				now,
				IDS.cargoAnalyst
			]
		)

		await client.query(
			`INSERT INTO access_policies (id, name, role_id, cargo_id, unidad_id, priority, version, created_at, updated_at)
			 VALUES
			   ($1, 'Demo Política Soporte', 2, NULL, $3, 10, 0, $4, $4),
			   ($2, 'Demo Política Portal', 8, NULL, NULL, 1, 0, $4, $4)
			 ON CONFLICT DO NOTHING`,
			[IDS.policySupport, IDS.policyPortal, IDS.unidadSupport, now]
		)
		await client.query(
			`INSERT INTO access_policy_group (access_policy_id, permission_group_id, created_at, updated_at)
			 VALUES ($1, $3, $5, $5), ($2, $4, $5, $5)
			 ON CONFLICT DO NOTHING`,
			[IDS.policySupport, IDS.policyPortal, IDS.groupSupport, IDS.groupPortal, now]
		)

		await client.query(
			`INSERT INTO employees (id, user_name, type, name, last_name, email, is_still_working, employee_code, nationality, cedula, location_id, unidad_id, cargo_id, extension, phone, version, created_at, updated_at)
			 VALUES
			   ($1, 'admin.demo', 'regular', 'Carlos', 'Mendoza', 'admin.demo@novatech.demo', true, 91001, 'V', 91000001, $5, $7, $10, ARRAY['02125550101'], ARRAY['04145550101'], 0, $13, $13),
			   ($2, 'soporte.demo', 'regular', 'Laura', 'Rivas', 'soporte.demo@novatech.demo', true, 91002, 'V', 91000002, $5, $8, $11, ARRAY['02125550102'], ARRAY['04145550102'], 0, $13, $13),
			   ($3, 'ana.torres', 'regular', 'Ana', 'Torres', 'ana.torres@novatech.demo', true, 91003, 'V', 91000003, $6, $9, $12, ARRAY['02415550103'], ARRAY['04145550103'], 0, $13, $13),
			   ($4, 'luis.vega', 'regular', 'Luis', 'Vega', 'luis.vega@novatech.demo', true, 91004, 'V', 91000004, $6, $9, $12, ARRAY['02415550104'], ARRAY['04145550104'], 0, $13, $13)
			 ON CONFLICT DO NOTHING`,
			[
				IDS.empAdmin,
				IDS.empSupport,
				IDS.empPortal,
				IDS.empBranch,
				IDS.locItFloor,
				IDS.locBranchNorth,
				IDS.unidadVpTech,
				IDS.unidadSupport,
				IDS.unidadOps,
				IDS.cargoAdmin,
				IDS.cargoSupport,
				IDS.cargoAnalyst,
				now
			]
		)

		await client.query(
			`INSERT INTO users (id, employee_id, role_id, user_type, status, password, password_change_at, password_never_expires, failed_attemps, password_history, created_at, updated_at)
			 VALUES
			   ($1, $4, 1, 'STAFF', 'ACTIVE', $7, $10, true, 0, ARRAY[]::varchar[], $10, $10),
			   ($2, $5, 2, 'STAFF', 'ACTIVE', $8, $10, true, 0, ARRAY[]::varchar[], $10, $10),
			   ($3, $6, 8, 'PORTAL', 'ACTIVE', $9, $10, true, 0, ARRAY[]::varchar[], $10, $10)
			 ON CONFLICT DO NOTHING`,
			[
				IDS.userAdmin,
				IDS.userSupport,
				IDS.userPortal,
				IDS.empAdmin,
				IDS.empSupport,
				IDS.empPortal,
				adminHash,
				staffHash,
				portalHash,
				now
			]
		)

		// 6. Hardware Catalog & Devices
		await client.query(
			`INSERT INTO main_categories (id, name) VALUES ('1', 'Computación'), ('2', 'Pantallas')
			 ON CONFLICT DO NOTHING`
		)
		await client.query(
			`INSERT INTO categories (id, name, main_category_id)
			 VALUES ('1', 'Computadoras', '1'), ('3', 'Laptops', '1'), ('5', 'Monitores', '2')
			 ON CONFLICT DO NOTHING`
		)
		await client.query(
			`INSERT INTO status (id, name) VALUES ('1', 'En Uso'), ('2', 'En Almacen')
			 ON CONFLICT DO NOTHING`
		)
		await client.query(
			`INSERT INTO brands (id, name, created_at, updated_at)
			 VALUES ($1, 'Dell Demo', $3, $3), ($2, 'Lenovo Demo', $3, $3)
			 ON CONFLICT DO NOTHING`,
			[IDS.brandDell, IDS.brandLenovo, now]
		)
		await client.query(
			`INSERT INTO category_brand (category_id, brand_id, created_at, updated_at)
			 VALUES ('1', $1, $3, $3), ('3', $2, $3, $3), ('5', $1, $3, $3)
			 ON CONFLICT DO NOTHING`,
			[IDS.brandDell, IDS.brandLenovo, now]
		)
		await client.query(
			`INSERT INTO memory_ram_types (id, name) VALUES ('DDR4', 'DDR4'), ('DDR5', 'DDR5')
			 ON CONFLICT DO NOTHING`
		)
		await client.query(
			`INSERT INTO hard_drive_capacities (id, name) VALUES ('512', 512), ('1000', 1000)
			 ON CONFLICT DO NOTHING`
		)
		await client.query(
			`INSERT INTO hard_drive_types (id, name) VALUES ('NVME', 'NVMe SSD'), ('SSD', 'SSD')
			 ON CONFLICT DO NOTHING`
		)
		const hddNvmeId = (
			await client.query(`SELECT id FROM hard_drive_types WHERE id = 'NVME' OR name = 'NVMe SSD' LIMIT 1`)
		).rows[0].id
		const hddSsdId = (
			await client.query(`SELECT id FROM hard_drive_types WHERE id = 'SSD' OR name = 'SSD' LIMIT 1`)
		).rows[0].id
		await client.query(
			`INSERT INTO processors (id, product_collection, number_model, cores, threads, frequency, name, created_at, updated_at)
			 VALUES
			   ($1, 'Core i7', 'DEMO-12700', 12, true, '2.1 GHz', 'Intel Core i7-12700 (Demo)', $3, $3),
			   ($2, 'Core i5', 'DEMO-1245U', 10, true, '1.6 GHz', 'Intel Core i5-1245U (Demo)', $3, $3)
			 ON CONFLICT DO NOTHING`,
			[IDS.procI7, IDS.procI5, now]
		)
		const procI7Id = (
			await client.query(`SELECT id FROM processors WHERE id = $1 OR number_model = 'DEMO-12700' LIMIT 1`, [
				IDS.procI7
			])
		).rows[0].id
		const procI5Id = (
			await client.query(`SELECT id FROM processors WHERE id = $1 OR number_model = 'DEMO-1245U' LIMIT 1`, [
				IDS.procI5
			])
		).rows[0].id
		await client.query(
			`INSERT INTO operating_systems (id, name) VALUES ('win', 'Windows')
			 ON CONFLICT DO NOTHING`
		)
		await client.query(
			`INSERT INTO operating_system_versions (id, name, build_number, version, operating_system_id)
			 VALUES ('demo-win11', 'Windows 11 Pro 23H2', '22631', '23H2', 'win')
			 ON CONFLICT DO NOTHING`
		)
		await client.query(
			`INSERT INTO operating_system_arqs (id, name) VALUES ('64', '64-bit')
			 ON CONFLICT DO NOTHING`
		)
		await client.query(
			`INSERT INTO models (id, name, category_id, brand_id, generic, created_at, updated_at)
			 VALUES
			   ($1, 'OptiPlex 7000 Demo', '1', $4, false, $6, $6),
			   ($2, 'ThinkPad T14 Demo', '3', $5, false, $6, $6),
			   ($3, 'Dell P2422H Demo', '5', $4, false, $6, $6)
			 ON CONFLICT DO NOTHING`,
			[IDS.modelOptiplex, IDS.modelThinkpad, IDS.modelMonitor, IDS.brandDell, IDS.brandLenovo, now]
		)
		await client.query(
			`INSERT INTO model_computers (id, model_series_id, category_id, memory_ram_type_id, memory_ram_slot_quantity, has_bluetooth, has_wifi_adapter, has_dvi, has_hdmi, has_vga, created_at, updated_at)
			 VALUES ($1, $1, '1', 'DDR4', 2, true, true, false, true, false, $2, $2)
			 ON CONFLICT DO NOTHING`,
			[IDS.modelOptiplex, now]
		)
		await client.query(
			`INSERT INTO model_laptops (id, model_series_id, category_id, memory_ram_type_id, memory_ram_slot_quantity, has_bluetooth, has_wifi_adapter, has_dvi, has_hdmi, has_vga, battery_model, created_at, updated_at)
			 VALUES ($1, $1, '3', 'DDR5', 2, true, true, false, true, false, 'BAT-T14-DEMO', $2, $2)
			 ON CONFLICT DO NOTHING`,
			[IDS.modelThinkpad, now]
		)
		await client.query(
			`INSERT INTO model_monitors (id, model_series_id, category_id, screen_size, has_dvi, has_hdmi, has_vga, created_at, updated_at)
			 VALUES ($1, $1, '5', 24, false, true, true, $2, $2)
			 ON CONFLICT DO NOTHING`,
			[IDS.modelMonitor, now]
		)

		await client.query(
			`INSERT INTO devices (id, activo, serial, status_id, category_id, brand_id, model_id, employee_id, parent_device_id, location_id, observation, version, created_at, updated_at)
			 VALUES
			   ($1, 'DEMO-PC-001', 'SN-DEMO-PC-001', '1', '1', $6, $8, $11, NULL, $14, 'Estación admin demo', 0, $16, $16),
			   ($2, 'DEMO-LT-002', 'SN-DEMO-LT-002', '1', '3', $7, $9, $12, NULL, $14, 'Laptop soporte demo', 0, $16, $16),
			   ($3, 'DEMO-PC-003', 'SN-DEMO-PC-003', '1', '1', $6, $8, $13, NULL, $15, 'Equipo demo sin antivirus (para probar bandeja Seguridad)', 0, $16, $16),
			   ($4, 'DEMO-MN-004', 'SN-DEMO-MN-004', '1', '5', $6, $10, $11, $1, $14, 'Monitor vinculado a DEMO-PC-001', 0, $16, $16),
			   ($5, 'DEMO-PC-005', 'SN-DEMO-PC-005', '2', '1', $6, $8, NULL, NULL, $17, 'Equipo disponible en almacén', 0, $16, $16)
			 ON CONFLICT DO NOTHING`,
			[
				IDS.devPcAdmin,
				IDS.devLaptopSupport,
				IDS.devPcUnprotected,
				IDS.devMonitorAdmin,
				IDS.devPcStock,
				IDS.brandDell,
				IDS.brandLenovo,
				IDS.modelOptiplex,
				IDS.modelThinkpad,
				IDS.modelMonitor,
				IDS.empAdmin,
				IDS.empSupport,
				IDS.empPortal,
				IDS.locItFloor,
				IDS.locBranchNorth,
				now,
				IDS.locWarehouse
			]
		)

		await client.query(
			`INSERT INTO device_computers (id, category_id, device_id, computer_name, processor_id, memory_ram, memory_ram_capacity, hard_drive_capacity_id, hard_drive_type_id, operating_system_version_id, operating_system_arq_id, mac_address, ip_address, created_at, updated_at)
			 VALUES
			   ($1, '1', $1, 'NT-HQ-PC01', $4, ARRAY[8,8]::numeric[], 16, '512', $7, 'demo-win11', '64', '00:1A:2B:3C:4D:01', '10.10.4.10', $6, $6),
			   ($2, '3', $2, 'NT-HQ-LT02', $5, ARRAY[16]::numeric[], 16, '512', $7, 'demo-win11', '64', '00:1A:2B:3C:4D:02', '10.10.4.11', $6, $6),
			   ($3, '1', $3, 'NT-BR-PC03', $4, ARRAY[8,0]::numeric[], 8, '512', $8, 'demo-win11', '64', '00:1A:2B:3C:4D:03', '10.20.1.25', $6, $6)
			 ON CONFLICT DO NOTHING`,
			[IDS.devPcAdmin, IDS.devLaptopSupport, IDS.devPcUnprotected, procI7Id, procI5Id, now, hddNvmeId, hddSsdId]
		)

		// 7. Software & Compliance
		await client.query(
			`INSERT INTO softwares (id, name, publisher, software_type, license_model, approval_status, description, is_active, version, created_at, updated_at)
			 VALUES
			   ($1, 'NovaAV Endpoint Protection', 'NovaSec Labs', 'ANTIVIRUS', 'SUBSCRIPTION', 'APPROVED', 'Antivirus corporativo de demostración', true, 0, $3, $3),
			   ($2, 'LibreOffice Suite', 'The Document Foundation', 'OFFICE', 'OPEN_SOURCE', 'APPROVED', 'Suite ofimática estándar demo', true, 0, $3, $3)
			 ON CONFLICT DO NOTHING`,
			[IDS.swAntivirus, IDS.swOffice, now]
		)
		await client.query(
			`INSERT INTO software_licenses (id, software_id, contract_code, total_seats, purchase_date, expiration_date, status, version, created_at, updated_at)
			 VALUES
			   ($1, $3, 'DEMO-AV-2027', 50, $5::date, $6::date, 'ACTIVE', 0, $7, $7),
			   ($2, $4, 'DEMO-OFF-FREE', 200, $5::date, NULL, 'ACTIVE', 0, $7, $7)
			 ON CONFLICT DO NOTHING`,
			[
				IDS.licAntivirus,
				IDS.licOffice,
				IDS.swAntivirus,
				IDS.swOffice,
				now.toISOString().slice(0, 10),
				nextYear.toISOString().slice(0, 10),
				now
			]
		)
		await client.query(
			`INSERT INTO software_assignments (id, software_id, software_license_id, device_id, employee_id, assigned_by_user_id, installed_version, status, assigned_at, version, created_at, updated_at)
			 VALUES
			   ($1, $4, $6, $8, $10, $12, '12.4.0', 'ACTIVE', $13, 0, $13, $13),
			   ($2, $4, $6, $9, $11, $12, '12.4.0', 'ACTIVE', $13, 0, $13, $13),
			   ($3, $5, $7, $8, $10, $12, '24.8.2', 'ACTIVE', $13, 0, $13, $13)
			 ON CONFLICT DO NOTHING`,
			[
				IDS.asgAv1,
				IDS.asgAv2,
				IDS.asgOffice1,
				IDS.swAntivirus,
				IDS.swOffice,
				IDS.licAntivirus,
				IDS.licOffice,
				IDS.devPcAdmin,
				IDS.devLaptopSupport,
				IDS.empAdmin,
				IDS.empSupport,
				IDS.userAdmin,
				now
			]
		)

		// 8. Knowledge Base
		await client.query(
			`INSERT INTO manuals (id, title, slug, summary, manual_type, format, content, document_version, status, author_user_id, published_at, version, created_at, updated_at)
			 VALUES
			   ($1, 'Guía de Conexión VPN Demo', 'demo-guia-conexion-vpn', 'Pasos rápidos para conectarse desde casa', 'USER_GUIDE', 'MARKDOWN', '# VPN Demo\n\n1. Abrir cliente VPN.\n2. Ingresar usuario corporativo.\n3. Confirmar conexión.', '1.0', 'PUBLISHED', $3, $4, 0, $4, $4),
			   ($2, 'Instalación de NovaAV Endpoint', 'demo-instalacion-novaav', 'Despliegue estándar del antivirus', 'INSTALLATION', 'MARKDOWN', '# NovaAV\n\nEjecutar instalador silencioso y verificar estado activo.', '1.0', 'PUBLISHED', $3, $4, 0, $4, $4)
			 ON CONFLICT DO NOTHING`,
			[IDS.manualVpn, IDS.manualAv, IDS.userAdmin, now]
		)
		await client.query(
			`INSERT INTO known_errors (id, code, title, symptoms, resolution_steps, workaround, severity, status, occurrence_count, reported_by_user_id, version, created_at, updated_at)
			 VALUES
			   ($1, 'KE-DEMO-001', 'Cola de impresión atascada en Windows 11', 'Los documentos quedan en estado Pendiente', 'Reiniciar servicio Spooler y limpiar carpeta PRINTERS', 'Reiniciar servicio Print Spooler', 'MEDIUM', 'ACTIVE', 4, $3, 0, $4, $4),
			   ($2, 'KE-DEMO-002', 'Desconexión intermitente WiFi en laptop', 'Pérdida de red al volver de suspensión', 'Actualizar controlador inalámbrico y desactivar ahorro de energía', 'Usar cable Ethernet temporalmente', 'LOW', 'ACTIVE', 2, $3, 0, $4, $4)
			 ON CONFLICT DO NOTHING`,
			[IDS.kePrintSpooler, IDS.keWifiDrop, IDS.userSupport, now]
		)

		// 9. Ticket Catalog & Tickets
		await client.query(
			`INSERT INTO ticket_areas (id, name, code, description, icon, is_active, sort_order, version, created_at, updated_at)
			 VALUES ($1, 'Tecnología Demo', 'TI-DEMO', 'Atención de soporte técnico e infraestructura', 'Monitor', true, 1, 0, $2, $2)
			 ON CONFLICT DO NOTHING`,
			[IDS.tAreaIt, now]
		)
		await client.query(
			`INSERT INTO ticket_categories (id, area_id, name, description, default_unidad_id, is_active, sort_order, version, created_at, updated_at)
			 VALUES ($1, $2, 'Estaciones de Trabajo', 'Software, hardware y periféricos', $3, true, 1, 0, $4, $4)
			 ON CONFLICT DO NOTHING`,
			[IDS.tCatWorkstation, IDS.tAreaIt, IDS.unidadSupport, now]
		)
		await client.query(
			`INSERT INTO ticket_templates (id, category_id, name, description, type, default_priority, first_response_minutes, resolution_minutes, routing_mode, default_unidad_id, allow_first_contact_resolution, allow_self_claim, allow_self_unit_creation, requires_approval, visibility_scope, requires_device, requires_location, is_active, sort_order, version, created_at, updated_at)
			 VALUES
			   ($1, $3, 'Instalación de Software', 'Solicitud de instalación de aplicaciones aprobadas', 'REQUEST', 'MEDIUM', 60, 480, 'FIXED_UNIT', $4, false, true, true, false, 'ALL_USERS', true, true, true, 1, 0, $5, $5),
			   ($2, $3, 'Falla en Equipo', 'Reporte de incidentes en PC o laptop', 'INCIDENT', 'HIGH', 30, 240, 'FIXED_UNIT', $4, true, true, true, false, 'ALL_USERS', true, true, true, 2, 0, $5, $5)
			 ON CONFLICT DO NOTHING`,
			[IDS.tTplSoftware, IDS.tTplIncident, IDS.tCatWorkstation, IDS.unidadSupport, now]
		)
		await client.query(
			`INSERT INTO tickets (id, code, template_id, area_id, category_id, type, priority, status, title, description, reporter_user_id, affected_employee_id, assigned_unidad_id, assigned_to_user_id, location_id, device_id, software_id, first_response_due_at, resolution_due_at, sla_status, version, created_at, updated_at)
			 VALUES
			   ($1, 'TK-DEMO-0001', $3, $5, $6, 'REQUEST', 'MEDIUM', 'OPEN', 'Instalar antivirus en equipo NT-BR-PC03', 'Solicitud demo de despliegue de antivirus en sucursal norte.', $7, $8, $9, NULL, $10, $11, $12, $13, $14, 'ON_TRACK', 0, $15, $15),
			   ($2, 'TK-DEMO-0002', $4, $5, $6, 'INCIDENT', 'HIGH', 'IN_PROGRESS', 'Lentitud intermitente en cola de impresión', 'Al imprimir reportes desde el escritorio se detiene la cola.', $7, $8, $9, $16, $10, $11, NULL, $13, $14, 'ON_TRACK', 0, $15, $15)
			 ON CONFLICT DO NOTHING`,
			[
				IDS.ticket1,
				IDS.ticket2,
				IDS.tTplSoftware,
				IDS.tTplIncident,
				IDS.tAreaIt,
				IDS.tCatWorkstation,
				IDS.userPortal,
				IDS.empPortal,
				IDS.unidadSupport,
				IDS.locBranchNorth,
				IDS.devPcUnprotected,
				IDS.swAntivirus,
				inOneHour,
				inOneDay,
				now,
				IDS.userSupport
			]
		)

		// 10. Tasks (To-Do)
		await client.query(
			`INSERT INTO tasks (id, title, description, status, visibility, priority, due_date, unidad_id, created_by, assigned_to, device_id, location_id, is_encrypted, version, created_at, updated_at)
			 VALUES
			   ($1, '[Antivirus] Instalar NovaAV en DEMO-PC-003', 'Tarea automática demo de ejemplo para Seguridad Informática.', 'pendiente', 'equipo', 'HIGH', $3, $4, $5, NULL, $6, $7, false, 0, $8, $8),
			   ($2, 'Verificar enlace secundario Sucursal Norte', 'Revisar métricas de latencia y disponibilidad del ISP de respaldo.', 'en_progreso', 'asignada', 'MEDIUM', $3, $9, $5, $10, NULL, $7, false, 0, $8, $8)
			 ON CONFLICT DO NOTHING`,
			[
				IDS.taskTeam,
				IDS.taskAssigned,
				inOneDay,
				IDS.unidadSecurity,
				IDS.userAdmin,
				IDS.devPcUnprotected,
				IDS.locBranchNorth,
				now,
				IDS.unidadSupport,
				IDS.userSupport
			]
		)

		await client.query('COMMIT')

		console.log('\nDatos demo cargados correctamente (idempotente):')
		console.log('  - Admin:   admin.demo@novatech.demo   / DemoAdmin2027!')
		console.log('  - Soporte: soporte.demo@novatech.demo / DemoStaff2027!')
		console.log('  - Portal:  ana.torres@novatech.demo   / DemoPortal2027!')
	} catch (error) {
		await client.query('ROLLBACK')
		throw error
	} finally {
		await client.end()
	}
}

main().catch(error => {
	console.error(`Error en demo:seed: ${error.message}`)
	process.exit(1)
})
