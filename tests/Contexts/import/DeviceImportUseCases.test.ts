import { StatusOptions } from '../../../src/Contexts/Device/Status/domain/StatusOptions'
import { ImportAliasEntityType } from '../../../src/Contexts/Import/domain/ImportAliasEntityType'
import { DeviceImportPreviewer } from '../../../src/Contexts/Import/application/DeviceImportPreviewer'
import { DeviceImportApplier } from '../../../src/Contexts/Import/application/DeviceImportApplier'
import type { ExcelDeviceImportParser as ExcelDeviceImportParserType } from '../../../src/Contexts/Import/infrastructure/ExcelDeviceImportParser'

const mockReadXlsxFile = jest.fn()
jest.doMock('read-excel-file/node', () => ({
	__esModule: true,
	default: mockReadXlsxFile
}))
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { ExcelDeviceImportParser } = require('../../../src/Contexts/Import/infrastructure/ExcelDeviceImportParser') as {
	ExcelDeviceImportParser: new () => ExcelDeviceImportParserType
}
import type { ImportCatalogSnapshot } from '../../../src/Contexts/Import/domain/DeviceImportTypes'
import type { DeviceImportCatalogLoader } from '../../../src/Contexts/Import/domain/DeviceImportCatalogLoader'
import type { ImportAliasRepository } from '../../../src/Contexts/Import/domain/ImportAliasRepository'
import type { ImportAliasManager } from '../../../src/Contexts/Import/application/ImportAliasManager'
import type { DeviceCreator } from '../../../src/Contexts/Device/Device/application/DeviceCreator'
import type { DeviceUpdater } from '../../../src/Contexts/Device/Device/application/DeviceUpdater'
import type { JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'

function makeSnapshot(): ImportCatalogSnapshot {
	return {
		locations: [
			{ id: 'loc-001', name: 'Agencia (001) San Bernardino', typeOfSiteId: '2', subnet: '10.100.1.0' },
			{ id: 'loc-piso5', name: 'Sede Administrativa - Piso 5', typeOfSiteId: '1', subnet: '10.235.5.0' },
			{ id: 'loc-alm', name: 'Almacén Central', typeOfSiteId: '3', subnet: null }
		],
		brands: [{ id: 'brand-lenovo', name: 'Lenovo' }],
		models: [
			{
				id: 'model-m720q',
				name: 'ThinkCentre M720q',
				brandId: 'brand-lenovo',
				categoryId: '1',
				generic: false,
				memoryRamSlotQuantity: 4
			}
		],
		processors: [
			{
				id: 'cpu-8400t',
				name: 'Intel Core i5-8400T 1.70GHz',
				productCollection: 'Core i5',
				numberModel: 'i5-8400T',
				frequency: '1.70GHz'
			}
		],
		operatingSystems: [
			{
				id: 'os-10-22h2',
				name: 'Windows 10 22H2',
				version: '22H2',
				buildNumber: '19045',
				operatingSystemFamilyId: 'win10'
			}
		],
		operatingSystemArqs: [{ id: 'arq-64', name: '64 bits' }],
		hardDriveCapacities: [{ id: 'hdd-500', name: '500 GB' }],
		hardDriveTypes: [
			{ id: 'type-hdd', name: 'HDD' },
			{ id: 'type-sdd', name: 'SDD' },
			{ id: 'type-sdd-m2', name: 'SDD M.2' }
		],
		employees: [{ id: 'emp-1', userName: 'frivera', name: 'Francisco', lastName: 'Rivera', isStillWorking: true }],
		devicesBySerial: new Map([
			[
				'SER-EXIST',
				{
					id: 'dev-exist',
					serial: 'SER-EXIST',
					activo: 'ACT-1',
					statusId: StatusOptions.INUSE,
					categoryId: '1',
					brandId: 'brand-lenovo',
					modelId: 'model-m720q',
					employeeId: 'emp-1',
					locationId: 'loc-001',
					observation: null,
					stockNumber: null,
					parentDeviceId: null,
					version: 3,
					computer: {
						computerName: 'PC-EXIST',
						processorId: 'cpu-8400t',
						memoryRam: [8, 0, 0, 0],
						memoryRamCapacity: 8,
						hardDriveCapacityId: 'hdd-500',
						hardDriveTypeId: 'type-hdd',
						operatingSystemId: 'os-10-22h2',
						operatingSystemArqId: 'arq-64',
						macAddress: null,
						ipAddress: '10.100.1.10'
					}
				}
			]
		]),
		devicesByComputerName: new Map()
	}
}

async function buildSampleWorkbookBuffer(): Promise<Buffer> {
	const header = [
		'Usuario',
		'Ubicacion',
		'Nombre_Equipo',
		'Sistema_Operativo',
		'Version_SO',
		'Arquitectura',
		'IPAddress',
		'Fabricante',
		'Tipo',
		'RAM',
		'RAM_Modulos',
		'RAM_Tipo',
		'HDD_principal',
		'HDD_restante',
		'Serial',
		'Modelo',
		'Procesador'
	]

	const dataRows = [
		// Row 2: UPDATE existing (empty Usuario -> preserve emp-1; RAM '8' == [8,0,0,0]; HDD 512 -> 500 + SDD)
		[
			'',
			'Agencia (001) San Bernardino',
			'PC-EXIST',
			'Microsoft Windows 10 Pro',
			'22H2',
			'64 bits',
			'10.100.1.99',
			'LENOVO',
			'Desktop',
			8,
			'8',
			'DDR4 SODIMM',
			512,
			350,
			'SER-EXIST',
			'ThinkCentre M720q',
			'Intel(R) Core(TM) i5-8400T CPU @ 1.70GHz'
		],
		// Row 3: CREATE new device (must always create with statusId=1 and activo=null)
		[
			'BNC\\frivera',
			'Sede Admin Piso 2 Alias',
			'PC-NEW-01',
			'Microsoft Windows 10 Pro',
			'22H2',
			'64 bits',
			'10.100.1.50',
			'LENOVO',
			'Desktop',
			8,
			'4_4',
			'DDR4 DIMM',
			500,
			390,
			'SER-NEW-01',
			'ThinkCentre M720q',
			'Intel(R) Core(TM) i5-8400T CPU @ 1.70GHz'
		],
		// Row 4: NEEDS_REVIEW (generic serial not in DB)
		[
			'BNC\\frivera',
			'Agencia (001) San Bernardino',
			'PC-GEN-01',
			'Microsoft Windows 10 Pro',
			'22H2',
			'64 bits',
			'10.100.1.60',
			'LENOVO',
			'Desktop',
			8,
			'8',
			'DDR4 DIMM',
			500,
			300,
			'To Be Filled By O.E.M.',
			'ThinkCentre M720q',
			'Intel(R) Core(TM) i5-8400T CPU @ 1.70GHz'
		],
		// Row 5: CREATE resolved via IPAddress vs locations.subnet (unstandardized location name)
		[
			'BNC\\frivera',
			'Torre BNC Gerencia Finanzas',
			'PC-SUBNET-01',
			'Microsoft Windows 10 Pro',
			'22H2',
			'64 bits',
			'10.235.5.44',
			'LENOVO',
			'Desktop',
			8,
			'8',
			'DDR4 DIMM',
			500,
			390,
			'SER-SUBNET-01',
			'ThinkCentre M720q',
			'Intel(R) Core(TM) i5-8400T CPU @ 1.70GHz'
		]
	]

	const errorRows = [
		['IP', 'Nombre', 'Error'],
		['10.100.1.200', 'PC-OFF', 'No responde a ping']
	]

	mockReadXlsxFile.mockResolvedValueOnce([
		{ sheet: 'Data', data: [header, ...dataRows] },
		{ sheet: 'Errores', data: errorRows }
	])

	return Buffer.from('mock-xlsx')
}

describe('DeviceImportPreviewer & DeviceImportApplier', () => {
	const actor: JwtPayloadUser = {
		sub: 'user-admin-id',
		userName: 'admin',
		roleId: 1,
		employeeId: 'emp-admin',
		userType: 'SYSTEM',
		authMethod: 'local'
	}

	it('parses Data/Errores sheets, preserves employeeId on empty UPDATE, resolves inlineAliases, and flags NEEDS_REVIEW', async () => {
		const buffer = await buildSampleWorkbookBuffer()
		const catalogLoader = {
			loadSnapshot: jest.fn().mockResolvedValue(makeSnapshot())
		} as unknown as DeviceImportCatalogLoader
		const importAliasRepository = {
			findAll: jest.fn().mockResolvedValue([]),
			upsertMany: jest.fn(),
			delete: jest.fn()
		} as unknown as ImportAliasRepository

		const previewer = new DeviceImportPreviewer({
			catalogLoader,
			importAliasRepository,
			parser: new ExcelDeviceImportParser()
		})

		const preview = await previewer.run({
			fileBuffer: buffer,
			inlineAliases: [
				{
					entityType: ImportAliasEntityType.LOCATION,
					sourceValue: 'Sede Admin Piso 2 Alias',
					targetId: 'loc-001'
				}
			]
		})

		expect(preview.sheetName).toBe('Data')
		expect(preview.errorsSheet?.totalRows).toBe(1)
		expect(preview.summary).toEqual(
			expect.objectContaining({
				totalRows: 4,
				toCreate: 2,
				toUpdate: 1,
				unchanged: 0,
				needsReview: 1,
				errorsSheetRows: 1
			})
		)

		const updateItem = preview.items.find(i => i.rowNumber === 2)
		expect(updateItem?.action).toBe('UPDATE')
		expect(updateItem?.updatePayload).toEqual({
			version: 3,
			ipAddress: '10.100.1.99',
			hardDriveTypeId: 'type-sdd'
		})
		expect(updateItem?.updatePayload?.employeeId).toBeUndefined()
		expect(updateItem?.updatePayload?.memoryRam).toBeUndefined()
		expect(updateItem?.updatePayload?.hardDriveCapacityId).toBeUndefined()

		const createItem = preview.items.find(i => i.rowNumber === 3)
		expect(createItem?.action).toBe('CREATE')
		expect(createItem?.createPayload).toEqual(
			expect.objectContaining({
				serial: 'SER-NEW-01',
				activo: null,
				statusId: StatusOptions.INUSE,
				employeeId: 'emp-1',
				locationId: 'loc-001',
				memoryRam: [4, 4, 0, 0]
			})
		)

		const reviewItem = preview.items.find(i => i.rowNumber === 4)
		expect(reviewItem?.action).toBe('NEEDS_REVIEW')

		const subnetItem = preview.items.find(i => i.rowNumber === 5)
		expect(subnetItem?.action).toBe('CREATE')
		expect(subnetItem?.createPayload?.locationId).toBe('loc-piso5')
	})

	it('persists inlineAliases and isolates per-row failures in DeviceImportApplier', async () => {
		const buffer = await buildSampleWorkbookBuffer()
		const catalogLoader = {
			loadSnapshot: jest.fn().mockResolvedValue(makeSnapshot())
		} as unknown as DeviceImportCatalogLoader
		const importAliasRepository = {
			findAll: jest.fn().mockResolvedValue([]),
			upsertMany: jest.fn(),
			delete: jest.fn()
		} as unknown as ImportAliasRepository

		const previewer = new DeviceImportPreviewer({
			catalogLoader,
			importAliasRepository,
			parser: new ExcelDeviceImportParser()
		})
		const importAliasManager = {
			upsertMany: jest.fn().mockResolvedValue([{ id: 'alias-1' }])
		} as unknown as ImportAliasManager
		const deviceCreator = {
			run: jest.fn().mockResolvedValue(undefined)
		} as unknown as DeviceCreator
		const deviceUpdater = {
			run: jest.fn().mockRejectedValueOnce(new Error('IP duplicada en red'))
		} as unknown as DeviceUpdater

		const applier = new DeviceImportApplier({
			previewer,
			importAliasManager,
			deviceCreator,
			deviceUpdater
		})

		const result = await applier.run({
			fileBuffer: buffer,
			user: actor,
			inlineAliases: [
				{
					entityType: ImportAliasEntityType.LOCATION,
					sourceValue: 'Sede Admin Piso 2 Alias',
					targetId: 'loc-001'
				}
			],
			persistInlineAliases: true
		})

		expect(importAliasManager.upsertMany).toHaveBeenCalledTimes(1)
		expect(deviceCreator.run).toHaveBeenCalledTimes(2)
		expect(deviceCreator.run).toHaveBeenCalledWith(expect.objectContaining({ suppressSecurityAlert: true }))
		expect(deviceUpdater.run).toHaveBeenCalledTimes(1)
		expect(deviceUpdater.run).toHaveBeenCalledWith(expect.objectContaining({ suppressSecurityAlert: true }))
		expect(result.persistedAliasesCount).toBe(1)
		expect(result.summary).toEqual({
			totalEvaluated: 4,
			created: 2,
			updated: 0,
			skippedUnchanged: 0,
			skippedNeedsReview: 1,
			failed: 1
		})
		expect(result.applied.map(item => item.serial)).toEqual(['SER-NEW-01', 'SER-SUBNET-01'])
		expect(result.applied.every(item => item.action === 'CREATE')).toBe(true)
		expect(result.pendingReview).toHaveLength(1)
		expect(result.pendingReview[0]).toEqual(
			expect.objectContaining({
				rowNumber: 4,
				serial: 'To Be Filled By O.E.M.'
			})
		)
		expect(result.pendingReview[0].reasons.length).toBeGreaterThan(0)
		expect(Array.isArray(result.unresolvedDependencies)).toBe(true)
		expect(result.failed[0].error).toContain('IP duplicada')
	})
})
