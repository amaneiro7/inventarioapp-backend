import { type AwilixContainer, asClass } from 'awilix'
import { SequelizeDeviceRepository } from '../../../Contexts/Device/Device/infrastructure/sequelize/SequelizeDeviceRepository'
import { SequelizeDeviceMonitoringRepository } from '../../../Contexts/Device/DeviceMonitoring/infra/sequelize/SequelizeDeviceMonitoringRepository'
import { DeviceCreator } from '../../../Contexts/Device/Device/application/DeviceCreator'
import { DeviceFinder } from '../../../Contexts/Device/Device/application/DeviceFinder'
import { DevicesFinderAll } from '../../../Contexts/Device/Device/application/DeviceFinderAll'
import { DeviceUpdater } from '../../../Contexts/Device/Device/application/DeviceUpdater'
import { DeviceRemover } from '../../../Contexts/Device/Device/application/DeviceRemover'
import { DeviceExcelService } from '../../../Contexts/Device/Device/application/DeviceExcelService'
import { DeviceSearchByCriteria } from '../../../Contexts/Device/Device/application/DeviceByCriteriaSearcher'
import { DeviceGetAllController } from '../../controllers/device/device.get-all.controller'
import { DeviceGetController } from '../../controllers/device/device.get.controller'
import { DevicePostController } from '../../controllers/device/device.post.controller'
import { DevicePatchController } from '../../controllers/device/device.patch.controller'
import { DeviceDeleteController } from '../../controllers/device/device.delete.controller'
import { DeviceDownloadExcelServiceController } from '../../controllers/device/device.download-excel-service.controller'
import { DeviceSearchByCriteriaController } from '../../controllers/device/device.search-by-criteria.controller'
import { DevicePingStatusController } from '../../controllers/device/device-pingstatus.controller'
import { DeviceMonitoringService } from '../../../Contexts/Device/DeviceMonitoring/application/DeviceMonitoringService'
import { DeviceMonitoringFinder } from '../../../Contexts/Device/DeviceMonitoring/application/DeviceMonitoringFinder'
import { DeviceMonitoringCreator } from '../../../Contexts/Device/DeviceMonitoring/application/DeviceMonitoringCreator'
import { DeviceMonitoringFinderAll } from '../../../Contexts/Device/DeviceMonitoring/application/DeviceMonitoringFinderAll'
import { SequelizeDeviceMonitoringUptimeRepository } from '../../../Contexts/Device/DeviceMonitoring/infra/sequelize/SequelizeDeviceMonitoringUptimeRepository'
import { DeviceMonitoringUptimeFinder } from '../../../Contexts/Device/DeviceMonitoring/application/DeviceMonitoringUptimeFinder'
import { DeviceMonitoringUptimeGetController } from '../../controllers/device/device-monitoring-uptime.controller'
import { DeviceMonitoringUptimeDashboard } from '../../../Contexts/Device/DeviceMonitoring/application/DeviceMonitoringUptimeDashboard'
import { DeviceMonitoringUptimeDashboardGetController } from '../../controllers/device/device-monitoring-uptime-dashboard.controller'
import { DeviceAgentSync } from '../../../Contexts/Device/Device/application/DeviceAgentSync'
import { DeviceAgentSyncPostController } from '../../controllers/device/device-agent-sync.controller'

export enum DeviceDependencies {
	Repository = 'deviceRepository',
	MonitoringRepository = 'deviceMonitoringRepository',
	Finder = 'deviceFinder',
	FinderAll = 'deviceFinderAll',
	Creator = 'deviceCreator',
	MonitoringFinder = 'deviceMonitoringFinder',
	MonitoringFinderAll = 'deviceMonitoringFinderAll',
	MonitoringCreator = 'deviceMonitoringCreator',
	MonitoringService = 'deviceMonitoringService',
	Updater = 'deviceUpdater',
	Remover = 'deviceRemover',
	ExcelService = 'deviceExcelService',
	SearchByCriteria = 'deviceSearchByCriteria',
	GetController = 'deviceGetController',
	GetAllController = 'deviceGetAllController',
	PostController = 'devicePostController',
	PatchController = 'devicePatchController',
	DeleteController = 'deviceDeleteController',
	PingStatusController = 'devicePingStatusController',
	GetByCriteriaController = 'deviceGetByCriteria',
	ExcelDownloadController = 'deviceExcelDownload',
	MonitoringUptimeRepository = 'deviceMonitoringUptimeRepository',
	MonitoringUptimeFinder = 'deviceMonitoringUptimeFinder',
	MonitoringUptimeGetController = 'deviceMonitoringUptimeGetController',
	MonitoringUptimeDashboard = 'deviceMonitoringUptimeDashboard',
	MonitoringUptimeDashboardGetController = 'deviceMonitoringUptimeDashboardGetController',
	AgentSync = 'deviceAgentSync',
	AgentSyncController = 'deviceAgentSyncPostController'
}

export const register = (container: AwilixContainer) => {
	container.register({
		[DeviceDependencies.Repository]: asClass(SequelizeDeviceRepository).singleton(),
		[DeviceDependencies.MonitoringRepository]: asClass(SequelizeDeviceMonitoringRepository).singleton(),
		[DeviceDependencies.MonitoringUptimeRepository]: asClass(SequelizeDeviceMonitoringUptimeRepository).singleton(),
		[DeviceDependencies.Finder]: asClass(DeviceFinder),
		[DeviceDependencies.FinderAll]: asClass(DevicesFinderAll),
		[DeviceDependencies.Creator]: asClass(DeviceCreator),
		[DeviceDependencies.MonitoringFinder]: asClass(DeviceMonitoringFinder),
		[DeviceDependencies.MonitoringFinderAll]: asClass(DeviceMonitoringFinderAll),
		[DeviceDependencies.MonitoringCreator]: asClass(DeviceMonitoringCreator).singleton(),
		[DeviceDependencies.Updater]: asClass(DeviceUpdater),
		[DeviceDependencies.Remover]: asClass(DeviceRemover),
		[DeviceDependencies.ExcelService]: asClass(DeviceExcelService),
		[DeviceDependencies.SearchByCriteria]: asClass(DeviceSearchByCriteria),
		[DeviceDependencies.GetController]: asClass(DeviceGetController),
		[DeviceDependencies.GetAllController]: asClass(DeviceGetAllController),
		[DeviceDependencies.PostController]: asClass(DevicePostController),
		[DeviceDependencies.PatchController]: asClass(DevicePatchController),
		[DeviceDependencies.DeleteController]: asClass(DeviceDeleteController),
		[DeviceDependencies.PingStatusController]: asClass(DevicePingStatusController),
		[DeviceDependencies.GetByCriteriaController]: asClass(DeviceSearchByCriteriaController),
		[DeviceDependencies.ExcelDownloadController]: asClass(DeviceDownloadExcelServiceController),
		[DeviceDependencies.MonitoringService]: asClass(DeviceMonitoringService).singleton(),
		[DeviceDependencies.MonitoringUptimeFinder]: asClass(DeviceMonitoringUptimeFinder).singleton(),
		[DeviceDependencies.MonitoringUptimeGetController]: asClass(DeviceMonitoringUptimeGetController).singleton(),
		[DeviceDependencies.MonitoringUptimeDashboard]: asClass(DeviceMonitoringUptimeDashboard).singleton(),
		[DeviceDependencies.MonitoringUptimeDashboardGetController]: asClass(
			DeviceMonitoringUptimeDashboardGetController
		).singleton(),
		[DeviceDependencies.AgentSync]: asClass(DeviceAgentSync),
		[DeviceDependencies.AgentSyncController]: asClass(DeviceAgentSyncPostController)
	})
}
