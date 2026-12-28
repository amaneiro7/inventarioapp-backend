import { sequelize } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import type { SequelizeModels } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { DeviceImportCatalogLoader } from '../../domain/DeviceImportCatalogLoader'
import type { ExistingDeviceCatalogItem, ImportCatalogSnapshot } from '../../domain/DeviceImportTypes'

export class SequelizeDeviceImportCatalogLoader extends DeviceImportCatalogLoader {
	async loadSnapshot(): Promise<ImportCatalogSnapshot> {
		const models = sequelize.models as SequelizeModels

		const [
			locationRows,
			brandRows,
			modelRows,
			processorRows,
			osRows,
			osArqRows,
			hddCapRows,
			hddTypeRows,
			employeeRows,
			deviceRows
		] = await Promise.all([
			models.Location.findAll({ attributes: ['id', 'name', 'typeOfSiteId', 'subnet'], raw: true }),
			models.Brand.findAll({ attributes: ['id', 'name'], raw: true }),
			models.Model.findAll({
				attributes: ['id', 'name', 'brandId', 'categoryId', 'generic'],
				include: [
					{
						model: models.ModelComputer,
						as: 'modelComputer',
						required: false,
						attributes: ['memoryRamSlotQuantity']
					},
					{
						model: models.ModelLaptop,
						as: 'modelLaptop',
						required: false,
						attributes: ['memoryRamSlotQuantity']
					}
				]
			}),
			models.Processor.findAll({
				attributes: ['id', 'name', 'productCollection', 'numberModel', 'frequency'],
				raw: true
			}),
			models.OperatingSystemVersion.findAll({
				attributes: ['id', 'name', 'version', 'buildNumber', 'operatingSystemFamilyId'],
				raw: true
			}),
			models.OperatingSystemArq.findAll({ attributes: ['id', 'name'], raw: true }),
			models.HardDriveCapacity.findAll({ attributes: ['id', 'name'], raw: true }),
			models.HardDriveType.findAll({ attributes: ['id', 'name'], raw: true }),
			models.Employee.findAll({
				attributes: ['id', 'userName', 'name', 'lastName', 'isStillWorking'],
				raw: true
			}),
			models.Device.findAll({
				attributes: [
					'id',
					'serial',
					'activo',
					'statusId',
					'categoryId',
					'brandId',
					'modelId',
					'employeeId',
					'locationId',
					'observation',
					'stockNumber',
					'parentDeviceId',
					'version'
				],
				include: [
					{
						model: models.DeviceComputer,
						as: 'computer',
						required: false,
						attributes: [
							'computerName',
							'processorId',
							'memoryRam',
							'memoryRamCapacity',
							'hardDriveCapacityId',
							'hardDriveTypeId',
							'operatingSystemId',
							'operatingSystemArqId',
							'macAddress',
							'ipAddress'
						]
					}
				]
			})
		])

		const devicesBySerial = new Map<string, ExistingDeviceCatalogItem>()
		const devicesByComputerName = new Map<string, ExistingDeviceCatalogItem>()

		for (const rawRow of deviceRows) {
			const plain = rawRow.get({ plain: true }) as unknown as {
				id: string
				serial: string | null
				activo: string | null
				statusId: string
				categoryId: string
				brandId: string
				modelId: string
				employeeId: string | null
				locationId: string | null
				observation: string | null
				stockNumber: string | null
				parentDeviceId: string | null
				version?: number
				computer?: {
					computerName: string | null
					processorId: string | null
					memoryRam: Array<number | string> | null
					memoryRamCapacity: number | string | null
					hardDriveCapacityId: string | null
					hardDriveTypeId: string | null
					operatingSystemId: string | null
					operatingSystemArqId: string | null
					macAddress: string | null
					ipAddress: string | null
				} | null
			}

			const item: ExistingDeviceCatalogItem = {
				id: plain.id,
				serial: plain.serial,
				activo: plain.activo,
				statusId: plain.statusId,
				categoryId: plain.categoryId,
				brandId: plain.brandId,
				modelId: plain.modelId,
				employeeId: plain.employeeId,
				locationId: plain.locationId,
				observation: plain.observation,
				stockNumber: plain.stockNumber,
				parentDeviceId: plain.parentDeviceId,
				version: plain.version ?? 0,
				computer: plain.computer
					? {
							computerName: plain.computer.computerName,
							processorId: plain.computer.processorId,
							memoryRam: (plain.computer.memoryRam ?? []).map(Number),
							memoryRamCapacity: Number(plain.computer.memoryRamCapacity ?? 0),
							hardDriveCapacityId: plain.computer.hardDriveCapacityId,
							hardDriveTypeId: plain.computer.hardDriveTypeId,
							operatingSystemId: plain.computer.operatingSystemId,
							operatingSystemArqId: plain.computer.operatingSystemArqId,
							macAddress: plain.computer.macAddress,
							ipAddress: plain.computer.ipAddress
						}
					: null
			}

			if (item.serial && item.serial.trim()) {
				devicesBySerial.set(item.serial.trim().toUpperCase(), item)
			}
			if (item.computer?.computerName && item.computer.computerName.trim()) {
				devicesByComputerName.set(item.computer.computerName.trim().toUpperCase(), item)
			}
		}

		const modelsCatalog: ImportCatalogSnapshot['models'] = modelRows.map(rawRow => {
			const plain = rawRow.get({ plain: true }) as unknown as {
				id: string
				name: string
				brandId: string
				categoryId: string
				generic: boolean
				modelComputer?: { memoryRamSlotQuantity: number | null } | null
				modelLaptop?: { memoryRamSlotQuantity: number | null } | null
			}
			return {
				id: plain.id,
				name: plain.name,
				brandId: plain.brandId,
				categoryId: plain.categoryId,
				generic: plain.generic,
				memoryRamSlotQuantity:
					plain.modelComputer?.memoryRamSlotQuantity ?? plain.modelLaptop?.memoryRamSlotQuantity ?? null
			}
		})

		return {
			locations: locationRows as unknown as ImportCatalogSnapshot['locations'],
			brands: brandRows as unknown as ImportCatalogSnapshot['brands'],
			models: modelsCatalog,
			processors: processorRows as unknown as ImportCatalogSnapshot['processors'],
			operatingSystems: osRows as unknown as ImportCatalogSnapshot['operatingSystems'],
			operatingSystemArqs: osArqRows as unknown as ImportCatalogSnapshot['operatingSystemArqs'],
			hardDriveCapacities: hddCapRows as unknown as ImportCatalogSnapshot['hardDriveCapacities'],
			hardDriveTypes: hddTypeRows as unknown as ImportCatalogSnapshot['hardDriveTypes'],
			employees: employeeRows as unknown as ImportCatalogSnapshot['employees'],
			devicesBySerial,
			devicesByComputerName
		}
	}
}
