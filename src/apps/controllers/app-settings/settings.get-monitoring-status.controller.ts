import type { Request, Response, NextFunction } from 'express'
import { type Controller } from '../controller'
import { type SettingsFinder } from '../../../Contexts/AppSettings/application/SettingsFinder'
import { AppSettingDefaults, AppSettingKeys } from '../../../Contexts/AppSettings/domain/entity/SettingsKeys'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { AppSettingsDependencies } from '../../di/app-settings/app-settings.di'

/**
 * Controller for retrieving lightweight monitoring status & schedule settings
 * accessible to users with monitoring permissions (without requiring `settings:read-list`).
 */
export class SettingsMonitoringStatusGetController implements Controller {
	async run(_req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const settingsFinder: SettingsFinder = container.resolve(AppSettingsDependencies.Finder)

			const [
				deviceEnabled,
				deviceStartHour,
				deviceEndHour,
				deviceStartDay,
				deviceEndDay,
				deviceDisableTimeChecks,
				locationEnabled,
				locationStartHour,
				locationEndHour,
				locationStartDay,
				locationEndDay,
				locationDisableTimeChecks
			] = await Promise.all([
				settingsFinder.findAsBoolean({
					key: AppSettingKeys.DEVICE_MONITORING.ENABLED,
					fallback: AppSettingDefaults.DEVICE_MONITORING.ENABLED
				}),
				settingsFinder.findAsNumber({
					key: AppSettingKeys.DEVICE_MONITORING.START_HOUR,
					fallback: AppSettingDefaults.DEVICE_MONITORING.START_HOUR
				}),
				settingsFinder.findAsNumber({
					key: AppSettingKeys.DEVICE_MONITORING.END_HOUR,
					fallback: AppSettingDefaults.DEVICE_MONITORING.END_HOUR
				}),
				settingsFinder.findAsNumber({
					key: AppSettingKeys.DEVICE_MONITORING.START_DAY_OF_WEEK,
					fallback: AppSettingDefaults.DEVICE_MONITORING.START_DAY_OF_WEEK
				}),
				settingsFinder.findAsNumber({
					key: AppSettingKeys.DEVICE_MONITORING.END_DAY_OF_WEEK,
					fallback: AppSettingDefaults.DEVICE_MONITORING.END_DAY_OF_WEEK
				}),
				settingsFinder.findAsBoolean({
					key: AppSettingKeys.DEVICE_MONITORING.DISABLE_TIME_CHECKS,
					fallback: AppSettingDefaults.DEVICE_MONITORING.DISABLE_TIME_CHECKS
				}),
				settingsFinder.findAsBoolean({
					key: AppSettingKeys.LOCATION_MONITORING.ENABLED,
					fallback: AppSettingDefaults.LOCATION_MONITORING.ENABLED
				}),
				settingsFinder.findAsNumber({
					key: AppSettingKeys.LOCATION_MONITORING.START_HOUR,
					fallback: AppSettingDefaults.LOCATION_MONITORING.START_HOUR
				}),
				settingsFinder.findAsNumber({
					key: AppSettingKeys.LOCATION_MONITORING.END_HOUR,
					fallback: AppSettingDefaults.LOCATION_MONITORING.END_HOUR
				}),
				settingsFinder.findAsNumber({
					key: AppSettingKeys.LOCATION_MONITORING.START_DAY_OF_WEEK,
					fallback: AppSettingDefaults.LOCATION_MONITORING.START_DAY_OF_WEEK
				}),
				settingsFinder.findAsNumber({
					key: AppSettingKeys.LOCATION_MONITORING.END_DAY_OF_WEEK,
					fallback: AppSettingDefaults.LOCATION_MONITORING.END_DAY_OF_WEEK
				}),
				settingsFinder.findAsBoolean({
					key: AppSettingKeys.LOCATION_MONITORING.DISABLE_TIME_CHECKS,
					fallback: AppSettingDefaults.LOCATION_MONITORING.DISABLE_TIME_CHECKS
				})
			])

			res.status(httpStatus[200].statusCode).json({
				deviceMonitoring: {
					enabled: deviceEnabled,
					startHour: deviceStartHour,
					endHour: deviceEndHour,
					startDayOfWeek: deviceStartDay,
					endDayOfWeek: deviceEndDay,
					disableTimeChecks: deviceDisableTimeChecks
				},
				locationMonitoring: {
					enabled: locationEnabled,
					startHour: locationStartHour,
					endHour: locationEndHour,
					startDayOfWeek: locationStartDay,
					endDayOfWeek: locationEndDay,
					disableTimeChecks: locationDisableTimeChecks
				}
			})
		} catch (error) {
			next(error)
		}
	}
}
