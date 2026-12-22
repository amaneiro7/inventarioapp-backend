import { type SoftwareDashboardDto } from '../domain/entity/SoftwareDashboard.dto'
import { type SoftwareDashboardRepository } from '../domain/repository/SoftwareDashboardRepository'

export class SoftwareDashboard {
	private readonly softwareDashboardRepository: SoftwareDashboardRepository

	constructor({ softwareDashboardRepository }: { softwareDashboardRepository: SoftwareDashboardRepository }) {
		this.softwareDashboardRepository = softwareDashboardRepository
	}

	async run(): Promise<SoftwareDashboardDto> {
		return this.softwareDashboardRepository.getDashboard()
	}
}
