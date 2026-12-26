import { asClass, asFunction, type AwilixContainer } from 'awilix'
import { SequelizeImportAliasRepository } from '../../../Contexts/Import/infrastructure/sequelize/SequelizeImportAliasRepository'
import { SequelizeDeviceImportCatalogLoader } from '../../../Contexts/Import/infrastructure/sequelize/SequelizeDeviceImportCatalogLoader'
import { ExcelDeviceImportParser } from '../../../Contexts/Import/infrastructure/ExcelDeviceImportParser'
import { ImportAliasManager } from '../../../Contexts/Import/application/ImportAliasManager'
import { DeviceImportPreviewer } from '../../../Contexts/Import/application/DeviceImportPreviewer'
import { DeviceImportApplier } from '../../../Contexts/Import/application/DeviceImportApplier'
import { ImportDevicesPreviewController } from '../../controllers/import/import.devices-preview.controller'
import { ImportDevicesApplyController } from '../../controllers/import/import.devices-apply.controller'
import { ImportAliasesGetAllController } from '../../controllers/import/import.aliases-get-all.controller'
import { ImportAliasesUpsertController } from '../../controllers/import/import.aliases-upsert.controller'
import { ImportAliasesDeleteController } from '../../controllers/import/import.aliases-delete.controller'

export enum ImportDependencies {
	ImportAliasRepository = 'importAliasRepository',
	DeviceImportCatalogLoader = 'deviceImportCatalogLoader',
	ExcelDeviceImportParser = 'excelDeviceImportParser',
	ImportAliasManager = 'importAliasManager',
	DeviceImportPreviewer = 'deviceImportPreviewer',
	DeviceImportApplier = 'deviceImportApplier',
	PreviewController = 'importDevicesPreviewController',
	ApplyController = 'importDevicesApplyController',
	AliasesGetAllController = 'importAliasesGetAllController',
	AliasesUpsertController = 'importAliasesUpsertController',
	AliasesDeleteController = 'importAliasesDeleteController'
}

export const register = (container: AwilixContainer) => {
	container.register({
		[ImportDependencies.ImportAliasRepository]: asClass(SequelizeImportAliasRepository).singleton(),
		[ImportDependencies.DeviceImportCatalogLoader]: asClass(SequelizeDeviceImportCatalogLoader).singleton(),
		[ImportDependencies.ExcelDeviceImportParser]: asClass(ExcelDeviceImportParser).singleton(),
		[ImportDependencies.ImportAliasManager]: asClass(ImportAliasManager),
		[ImportDependencies.DeviceImportPreviewer]: asFunction(
			({ deviceImportCatalogLoader, importAliasRepository, excelDeviceImportParser }) =>
				new DeviceImportPreviewer({
					catalogLoader: deviceImportCatalogLoader,
					importAliasRepository,
					parser: excelDeviceImportParser
				})
		),
		[ImportDependencies.DeviceImportApplier]: asFunction(
			({ deviceImportPreviewer, importAliasManager, deviceCreator, deviceUpdater }) =>
				new DeviceImportApplier({
					previewer: deviceImportPreviewer,
					importAliasManager,
					deviceCreator,
					deviceUpdater
				})
		),
		[ImportDependencies.PreviewController]: asClass(ImportDevicesPreviewController),
		[ImportDependencies.ApplyController]: asClass(ImportDevicesApplyController),
		[ImportDependencies.AliasesGetAllController]: asClass(ImportAliasesGetAllController),
		[ImportDependencies.AliasesUpsertController]: asClass(ImportAliasesUpsertController),
		[ImportDependencies.AliasesDeleteController]: asClass(ImportAliasesDeleteController)
	})
}
