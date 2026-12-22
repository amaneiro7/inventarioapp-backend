import { type NextFunction, type Request, type Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { type ShipmentDashboard } from '../../../Contexts/Shipment/Shipment/application/ShipmentDashboard'
import { type Controller } from '../controller'

export class ShipmentDashboardGetController implements Controller {
	private readonly shipmentDashboard: ShipmentDashboard

	constructor({ shipmentDashboard }: { shipmentDashboard: ShipmentDashboard }) {
		this.shipmentDashboard = shipmentDashboard
	}

	async run(_req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const dashboard = await this.shipmentDashboard.run()
			res.status(httpStatus[200].statusCode).json(dashboard)
		} catch (error) {
			next(error)
		}
	}
}
