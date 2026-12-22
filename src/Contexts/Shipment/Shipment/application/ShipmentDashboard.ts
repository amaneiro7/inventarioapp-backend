import { type ShipmentDashboardDto } from '../domain/entity/ShipmentDashboard.dto'
import { type ShipmentDashboardRepository } from '../domain/repository/ShipmentDashboardRepository'

export class ShipmentDashboard {
	private readonly shipmentDashboardRepository: ShipmentDashboardRepository

	constructor({ shipmentDashboardRepository }: { shipmentDashboardRepository: ShipmentDashboardRepository }) {
		this.shipmentDashboardRepository = shipmentDashboardRepository
	}

	async run(): Promise<ShipmentDashboardDto> {
		return this.shipmentDashboardRepository.getDashboard()
	}
}
