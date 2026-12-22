import { col, fn, Op } from 'sequelize'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { ManualModel } from '../../../Manual/infrastructure/sequelize/ManualSchema'
import { ManualStatusEnum } from '../../../Manual/domain/entity/Manual.dto'
import { KnownErrorModel } from '../../../KnownError/infrastructure/sequelize/KnownErrorSchema'
import { type KnowledgeBaseDashboardRepository } from '../../domain/repository/KnowledgeBaseDashboardRepository'
import {
	type KnowledgeBaseCountItem,
	type KnowledgeBaseDashboardDto,
	type RecentPublishedManualDto,
	type TopRecurringKnownErrorDto
} from '../../domain/entity/KnowledgeBaseDashboard.dto'

export class SequelizeKnowledgeBaseDashboardRepository implements KnowledgeBaseDashboardRepository {
	private readonly cacheKey = 'knowledgeBase:dashboard'
	private readonly cache: CacheService

	constructor({ cache }: { cache: CacheService }) {
		this.cache = cache
	}

	async getDashboard(): Promise<KnowledgeBaseDashboardDto> {
		return this.cache.getCachedData<KnowledgeBaseDashboardDto>({
			cacheKey: this.cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const [
					manualStatusRows,
					manualFormatRows,
					knownErrorStatusRows,
					knownErrorSeverityRows,
					verifiedKnownErrors,
					totalOccurrencesRaw,
					topKnownErrorsRows,
					recentManualsRows
				] = await Promise.all([
					ManualModel.findAll({
						attributes: ['status', [fn('COUNT', col('id')), 'count']],
						group: ['status'],
						raw: true
					}) as unknown as Promise<Array<{ status: string; count: string | number }>>,
					ManualModel.findAll({
						attributes: ['format', [fn('COUNT', col('id')), 'count']],
						group: ['format'],
						raw: true
					}) as unknown as Promise<Array<{ format: string; count: string | number }>>,
					KnownErrorModel.findAll({
						attributes: ['status', [fn('COUNT', col('id')), 'count']],
						group: ['status'],
						raw: true
					}) as unknown as Promise<Array<{ status: string; count: string | number }>>,
					KnownErrorModel.findAll({
						attributes: ['severity', [fn('COUNT', col('id')), 'count']],
						group: ['severity'],
						raw: true
					}) as unknown as Promise<Array<{ severity: string; count: string | number }>>,
					KnownErrorModel.count({ where: { verifiedByUserId: { [Op.ne]: null } } }),
					KnownErrorModel.sum('occurrenceCount'),
					KnownErrorModel.findAll({
						attributes: ['id', 'code', 'title', 'severity', 'status', 'occurrenceCount'],
						order: [['occurrenceCount', 'DESC']],
						limit: 10,
						raw: true
					}) as unknown as Promise<TopRecurringKnownErrorDto[]>,
					ManualModel.findAll({
						where: { status: ManualStatusEnum.PUBLISHED },
						attributes: ['id', 'title', 'slug', 'manualType', 'format', 'publishedAt'],
						order: [['publishedAt', 'DESC']],
						limit: 5,
						raw: true
					}) as unknown as Promise<RecentPublishedManualDto[]>
				])

				const manualsByStatus: KnowledgeBaseCountItem[] = manualStatusRows.map(r => ({
					key: r.status,
					count: Number(r.count)
				}))
				const manualsByFormat: KnowledgeBaseCountItem[] = manualFormatRows.map(r => ({
					key: r.format,
					count: Number(r.count)
				}))
				const knownErrorsByStatus: KnowledgeBaseCountItem[] = knownErrorStatusRows.map(r => ({
					key: r.status,
					count: Number(r.count)
				}))
				const knownErrorsBySeverity: KnowledgeBaseCountItem[] = knownErrorSeverityRows.map(r => ({
					key: r.severity,
					count: Number(r.count)
				}))

				const countByKey = (list: KnowledgeBaseCountItem[], key: string): number =>
					list.find(item => item.key === key)?.count ?? 0
				const sumCounts = (list: KnowledgeBaseCountItem[]): number =>
					list.reduce((acc, item) => acc + item.count, 0)

				const publishedManuals = countByKey(manualsByStatus, ManualStatusEnum.PUBLISHED)
				const draftManuals = countByKey(manualsByStatus, ManualStatusEnum.DRAFT)
				const archivedManuals = countByKey(manualsByStatus, ManualStatusEnum.ARCHIVED)

				const totalKnownErrors = sumCounts(knownErrorsByStatus)

				return {
					totals: {
						totalManuals: sumCounts(manualsByStatus),
						publishedManuals,
						draftManuals,
						archivedManuals,
						totalKnownErrors,
						verifiedKnownErrors,
						unverifiedKnownErrors: Math.max(0, totalKnownErrors - verifiedKnownErrors),
						totalOccurrences: Number(totalOccurrencesRaw ?? 0)
					},
					manualsByStatus,
					manualsByFormat,
					knownErrorsBySeverity,
					knownErrorsByStatus,
					topRecurringKnownErrors: topKnownErrorsRows,
					recentPublishedManuals: recentManualsRows
				}
			}
		})
	}
}
