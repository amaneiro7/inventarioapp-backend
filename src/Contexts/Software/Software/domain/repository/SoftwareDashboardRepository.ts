import { type SoftwareDashboardDto } from '../entity/SoftwareDashboard.dto'

export abstract class SoftwareDashboardRepository {
	abstract getDashboard(): Promise<SoftwareDashboardDto>
}
