import { type KnowledgeBaseDashboardDto } from '../entity/KnowledgeBaseDashboard.dto'

export abstract class KnowledgeBaseDashboardRepository {
	abstract getDashboard(): Promise<KnowledgeBaseDashboardDto>
}
