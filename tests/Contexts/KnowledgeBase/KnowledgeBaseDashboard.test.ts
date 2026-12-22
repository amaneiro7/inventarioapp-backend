import { KnowledgeBaseDashboard } from '../../../src/Contexts/KnowledgeBase/Shared/application/KnowledgeBaseDashboard'
import { type KnowledgeBaseDashboardDto } from '../../../src/Contexts/KnowledgeBase/Shared/domain/entity/KnowledgeBaseDashboard.dto'
import { type KnowledgeBaseDashboardRepository } from '../../../src/Contexts/KnowledgeBase/Shared/domain/repository/KnowledgeBaseDashboardRepository'

describe('KnowledgeBaseDashboard', () => {
	it('should return aggregated manuals and known errors dashboard metrics', async () => {
		const mockDashboard: KnowledgeBaseDashboardDto = {
			totals: {
				totalManuals: 14,
				publishedManuals: 10,
				draftManuals: 3,
				archivedManuals: 1,
				totalKnownErrors: 9,
				verifiedKnownErrors: 6,
				unverifiedKnownErrors: 3,
				totalOccurrences: 42
			},
			manualsByStatus: [
				{ key: 'PUBLISHED', count: 10 },
				{ key: 'DRAFT', count: 3 },
				{ key: 'ARCHIVED', count: 1 }
			],
			manualsByFormat: [
				{ key: 'MARKDOWN', count: 8 },
				{ key: 'PDF', count: 6 }
			],
			knownErrorsBySeverity: [
				{ key: 'HIGH', count: 4 },
				{ key: 'MEDIUM', count: 5 }
			],
			knownErrorsByStatus: [
				{ key: 'VERIFIED', count: 6 },
				{ key: 'DRAFT', count: 3 }
			],
			topRecurringKnownErrors: [
				{
					id: 'ke-1',
					code: 'KE-001',
					title: 'Error de impresora térmica en taquilla',
					severity: 'HIGH',
					status: 'VERIFIED',
					occurrenceCount: 15
				}
			],
			recentPublishedManuals: [
				{
					id: 'man-1',
					title: 'Guía de configuración VPN',
					slug: 'guia-configuracion-vpn',
					manualType: 'GUIDE',
					format: 'PDF',
					publishedAt: new Date('2026-12-20T10:00:00.000Z')
				}
			]
		}

		const knowledgeBaseDashboardRepository: jest.Mocked<KnowledgeBaseDashboardRepository> = {
			getDashboard: jest.fn().mockResolvedValue(mockDashboard)
		}

		const useCase = new KnowledgeBaseDashboard({ knowledgeBaseDashboardRepository })
		const result = await useCase.run()

		expect(knowledgeBaseDashboardRepository.getDashboard).toHaveBeenCalledTimes(1)
		expect(result).toEqual(mockDashboard)
	})
})
