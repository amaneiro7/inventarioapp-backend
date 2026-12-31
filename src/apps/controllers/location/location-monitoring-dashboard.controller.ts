import type { Request, Response, NextFunction } from 'express'
import { type Controller } from '../controller'
import { type LocationMonitoringDashboard } from '../../../Contexts/Location/LocationMonitoring/application/LocationMonitoringDashboard'
import { type SettingsFinder } from '../../../Contexts/AppSettings/application/SettingsFinder'
import { AppSettingDefaults, AppSettingKeys } from '../../../Contexts/AppSettings/domain/entity/SettingsKeys'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { LocationMonitoringDependencies } from '../../di/location/location-monitoring.di'
import { AppSettingsDependencies } from '../../di/app-settings/app-settings.di'

/**
 * Controller for retrieving overall location monitoring dashboard data.
 */
export class LocationMonitoringDashboardGetController implements Controller {
	/**
	 * Handles the request to get overall location monitoring dashboard data.
	 * @param {Request} req - The Express request object, containing criteria in `req.criteria`.
	 * @param {Response} res - The Express response object.
	 * @param {NextFunction} next - The Express next middleware function.
	 * @returns {Promise<void>} A promise that resolves when the response is sent or an error is passed to the next middleware.
	 */
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const getAll: LocationMonitoringDashboard = container.resolve(
				LocationMonitoringDependencies.LocationMonitoringDashboard
			)
			const settingsFinder: SettingsFinder = container.resolve(AppSettingsDependencies.Finder)
			const [data, monitoringEnabled] = await Promise.all([
				getAll.run(req.criteria!),
				settingsFinder.findAsBoolean({
					key: AppSettingKeys.LOCATION_MONITORING.ENABLED,
					fallback: AppSettingDefaults.LOCATION_MONITORING.ENABLED
				})
			])
			res.status(httpStatus[200].statusCode).json({ ...data, monitoringEnabled })
		} catch (error) {
			next(error)
		}
	}
}
