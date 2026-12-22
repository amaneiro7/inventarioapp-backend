import { type KnowledgeBaseDashboardDto } from '../domain/entity/KnowledgeBaseDashboard.dto'
import { type KnowledgeBaseDashboardRepository } from '../domain/repository/KnowledgeBaseDashboardRepository'

export class KnowledgeBaseDashboard {
	private readonly knowledgeBaseDashboardRepository: KnowledgeBaseDashboardRepository

	constructor({
		knowledgeBaseDashboardRepository
	}: {
		knowledgeBaseDashboardRepository: KnowledgeBaseDashboardRepository
	}) {
		this.knowledgeBaseDashboardRepository = knowledgeBaseDashboardRepository
	}

	async run(): Promise<KnowledgeBaseDashboardDto> {
		return this.knowledgeBaseDashboardRepository.getDashboard()
	}
}
