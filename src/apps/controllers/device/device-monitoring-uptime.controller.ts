import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { container } from '../../di/container'
import { DeviceDependencies } from '../../di/device/device.di'
import { type DeviceMonitoringUptimeFinder } from '../../../Contexts/Device/DeviceMonitoring/application/DeviceMonitoringUptimeFinder'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'

export class DeviceMonitoringUptimeGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const finder: DeviceMonitoringUptimeFinder = container.resolve(DeviceDependencies.MonitoringUptimeFinder)
			const id = String(req.params.id)
			const from = req.query.from ? new Date(String(req.query.from)) : undefined
			const to = req.query.to ? new Date(String(req.query.to)) : undefined

			const data = await finder.run({ deviceId: id, from, to })
			res.status(httpStatus[200].statusCode).json(data)
		} catch (error) {
			next(error)
		}
	}
}
