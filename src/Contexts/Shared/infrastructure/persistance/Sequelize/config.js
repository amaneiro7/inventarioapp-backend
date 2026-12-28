require('dotenv').config()

const {
	POSTGRES_USER: username,
	POSTGRES_PASSWORD: password,
	POSTGRES_DB: database,
	POSTGRES_HOST: host,
	POSTGRES_PORT: port
} = process.env

module.exports = {
	development: {
		username,
		password,
		database,
		port,
		host,
		dialect: 'postgres',
		migrationStorage: 'sequelize',
		migrationStorageTableName: 'sequelize_migrations',
		seederStorage: 'sequelize',
		seederStorageTableName: 'sequelize_data'
	},
	test: {
		username,
		password,
		database: process.env.POSTGRES_TEST_DB || 'inventory_test',
		port: port ? Number(port) : 5430,
		host,
		dialect: 'postgres',
		migrationStorage: 'sequelize',
		migrationStorageTableName: 'sequelize_migrations',
		seederStorage: 'sequelize',
		seederStorageTableName: 'sequelize_data'
	},
	production: {
		username,
		password,
		database,
		port: 5430,
		host,
		dialect: 'postgres',
		migrationStorage: 'sequelize',
		migrationStorageTableName: 'sequelize_migrations',
		seederStorage: 'sequelize',
		seederStorageTableName: 'sequelize_data'
	}
}
