import { DeviceMonitoringUptimeDashboard } from '../../../src/Contexts/Device/DeviceMonitoring/application/DeviceMonitoringUptimeDashboard'
import { LocationMonitoringUptimeDashboard } from '../../../src/Contexts/Location/LocationMonitoring/application/LocationMonitoringUptimeDashboard'
import { type GlobalUptimeDashboardDto } from '../../../src/Contexts/Shared/domain/Monitoring/domain/entity/MonitoringUptime.dto'
import { type MonitoringUptimeRepository } from '../../../src/Contexts/Shared/domain/Monitoring/domain/repository/MonitoringUptimeRepository'

const createMockRepo = (dashboard: GlobalUptimeDashboardDto): jest.Mocked<MonitoringUptimeRepository> => ({
	recordTransitionsBatch: jest.fn(),
	closeAllOpen: jest.fn(),
	recoverStaleOpenIntervals: jest.fn(),
	getUptimeSummary: jest.fn(),
	getGlobalDashboard: jest.fn().mockResolvedValue(dashboard)
})

describe('Global Uptime Dashboards', () => {
	const mockDashboard: GlobalUptimeDashboardDto = {
		from: new Date('2026-11-22T00:00:00.000Z'),
		to: new Date('2026-12-22T00:00:00.000Z'),
		globalUptimePercentage: 99.45,
		totalOnlineSeconds: 100000,
		totalOfflineSeconds: 550,
		totalMonitoredSeconds: 100550,
		totalOutages: 4,
		currentlyOfflineCount: 1,
		avgOutageDurationSeconds: 138,
		topTargetsWithMostOutages: [
			{
				targetId: 'target-1',
				targetLabel: 'SRV-BNC-01',
				outagesCount: 3,
				totalOfflineSeconds: 450,
				totalMonitoredSeconds: 50450,
				uptimePercentage: 99.11
			}
		],
		activeOutages: [
			{
				id: 'interval-1',
				targetId: 'target-1',
				targetLabel: 'SRV-BNC-01',
				startedAt: new Date('2026-12-22T14:00:00.000Z'),
				durationSeconds: 300
			}
		]
	}

	it('should return global device uptime dashboard with default 30-day range when dates are omitted', async () => {
		const repo = createMockRepo(mockDashboard)
		const useCase = new DeviceMonitoringUptimeDashboard({ deviceMonitoringUptimeRepository: repo })

		const result = await useCase.run()

		expect(repo.getGlobalDashboard).toHaveBeenCalledTimes(1)
		const callArg = repo.getGlobalDashboard.mock.calls[0][0]
		const diffDays = (callArg.to.getTime() - callArg.from.getTime()) / (1000 * 60 * 60 * 24)
		expect(diffDays).toBeCloseTo(30, 5)
		expect(result).toEqual(mockDashboard)
	})

	it('should return global location uptime dashboard with explicit date range', async () => {
		const repo = createMockRepo(mockDashboard)
		const useCase = new LocationMonitoringUptimeDashboard({ locationMonitoringUptimeRepository: repo })
		const from = new Date('2026-12-01T00:00:00.000Z')
		const to = new Date('2026-12-15T00:00:00.000Z')

		const result = await useCase.run({ from, to })

		expect(repo.getGlobalDashboard).toHaveBeenCalledWith({ from, to })
		expect(result).toEqual(mockDashboard)
	})
})
