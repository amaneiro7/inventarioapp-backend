import 'reflect-metadata'
import { InventarioBackendApp } from './InventarioBackendApp'

const app = new InventarioBackendApp()
let isShuttingDown = false

async function main() {
	try {
		await app.start().catch(handleError)
	} catch (e) {
		handleError(e)
	}
}

async function shutdown(signal: string): Promise<void> {
	if (isShuttingDown) return
	isShuttingDown = true
	console.info(`Señal ${signal} recibida. Cerrando servidor...`)
	try {
		await app.stop()
		process.exit(0)
	} catch (err) {
		console.error('Error durante el apagado:', err)
		process.exit(1)
	}
}

process.on('SIGINT', () => {
	void shutdown('SIGINT')
})

process.on('SIGTERM', () => {
	void shutdown('SIGTERM')
})

process.on('uncaughtException', err => {
	console.error('uncaughtException', err)
	process.exit(1)
})

function handleError(e: unknown) {
	console.log(e)
	process.exit(1)
}

void main()
