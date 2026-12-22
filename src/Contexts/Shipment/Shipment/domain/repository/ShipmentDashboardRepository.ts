import { type ShipmentDashboardDto } from '../entity/ShipmentDashboard.dto'

export abstract class ShipmentDashboardRepository {
	abstract getDashboard(): Promise<ShipmentDashboardDto>
}
