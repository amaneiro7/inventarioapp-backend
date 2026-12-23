import { type Router } from 'express'
import { container } from '../../di/container'
import { SharedDependencies } from '../../di/shared.di'
import { type HealthGetController } from '../../controllers/shared/health.get.controller'

export const register = async (router: Router) => {
	const healthController: HealthGetController = container.resolve(SharedDependencies.HealthGetController)

	/**
	 * @swagger
	 * /health:
	 *   get:
	 *     tags:
	 *       - Sistema
	 *     summary: Verificar salud del sistema y dependencias
	 *     description: Reporta el estado de conectividad con PostgreSQL, Redis, RabbitMQ y MongoDB (failover).
	 *     responses:
	 *       '200':
	 *         description: Servicio operativo (`status` `ok` o `degraded`).
	 *       '503':
	 *         description: Base de datos principal no disponible.
	 */
	router.get('/health', healthController.run.bind(healthController))
}
