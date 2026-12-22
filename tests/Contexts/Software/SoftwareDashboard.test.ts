import { SoftwareDashboard } from '../../../src/Contexts/Software/Software/application/SoftwareDashboard'
import { type SoftwareDashboardDto } from '../../../src/Contexts/Software/Software/domain/entity/SoftwareDashboard.dto'
import { type SoftwareDashboardRepository } from '../../../src/Contexts/Software/Software/domain/repository/SoftwareDashboardRepository'

describe('SoftwareDashboard', () => {
	it('should return aggregated software and license dashboard metrics', async () => {
		const mockDashboard: SoftwareDashboardDto = {
			totals: {
				totalSoftware: 12,
				activeSoftware: 10,
				totalLicenses: 8,
				activeLicenses: 6,
				expiredLicenses: 1,
				expiringSoon30Days: 2,
				activeAssignments: 45,
				totalSeats: 100,
				usedSeats: 45,
				availableSeats: 55
			},
			licensesByStatus: [
				{ status: 'ACTIVE', count: 6 },
				{ status: 'EXPIRED', count: 2 }
			],
			expiringLicenses: [
				{
					id: 'lic-1',
					softwareId: 'sw-1',
					softwareName: 'Microsoft 365',
					contractCode: 'CTR-001',
					expirationDate: '2027-01-10',
					totalSeats: 50,
					usedSeats: 30
				}
			],
			topAssignedSoftware: [
				{
					softwareId: 'sw-1',
					softwareName: 'Microsoft 365',
					publisher: 'Microsoft',
					activeAssignments: 30
				}
			]
		}

		const softwareDashboardRepository: jest.Mocked<SoftwareDashboardRepository> = {
			getDashboard: jest.fn().mockResolvedValue(mockDashboard)
		}

		const useCase = new SoftwareDashboard({ softwareDashboardRepository })
		const result = await useCase.run()

		expect(softwareDashboardRepository.getDashboard).toHaveBeenCalledTimes(1)
		expect(result).toEqual(mockDashboard)
	})
})
