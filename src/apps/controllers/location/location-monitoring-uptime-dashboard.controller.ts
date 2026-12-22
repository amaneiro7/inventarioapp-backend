import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { container } from '../../di/container'
import { LocationMonitoringDependencies } from '../../di/location/location-monitoring.di'
import { type LocationMonitoringUptimeDashboard } from '../../../Contexts/Location/LocationMonitoring/application/LocationMonitoringUptimeDashboard'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'

export class LocationMonitoringUptimeDashboardGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const dashboard: LocationMonitoringUptimeDashboard = container.resolve(
				LocationMonitoringDependencies.LocationMonitoringUptimeDashboard
			)
			const from = req.query.from ? new Date(String(req.query.from)) : undefined
			const to = req.query.to ? new Date(String(req.query.to)) : undefined

			const data = await dashboard.run({ from, to })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
