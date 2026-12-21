import { randomUUID } from 'node:crypto'
import { HistoryEnricher } from '../../../src/Contexts/History/domain/service/HistoryEnricher'
import { type HistoryDto } from '../../../src/Contexts/History/domain/entity/History.dto'
import { historyEntityTypes } from '../../../src/Contexts/History/domain/valueObject/HistoryEntityType'

function makeHistoryRecord(overrides: Partial<HistoryDto> = {}): HistoryDto {
	return {
		id: randomUUID(),
		entityType: historyEntityTypes.DEVICE,
		entityId: randomUUID(),
		deviceId: null,
		device: null,
		userId: randomUUID(),
		user: null,
		employeeId: null,
		employee: null,
		action: 'UPDATE',
		oldData: {},
		newData: {},
		createdAt: new Date('2026-12-20T12:00:00.000Z'),
		...overrides
	}
}

describe('HistoryEnricher', () => {
	it('should enrich scalar IDs, actor user IDs, array IDs, and DELETE/UNASSIGN snapshots', async () => {
		const mockRepo = <T extends Record<string, unknown>>(items: T[], supportsFindByIds = true) => {
			const map = new Map(items.map(item => [String(item.id), item]))
			return {
				findById: jest.fn(async (id: string | number) => map.get(String(id)) ?? null),
				...(supportsFindByIds
					? {
							findByIds: jest.fn(async (ids: Array<string | number>) =>
								ids.map(id => map.get(String(id))).filter(Boolean)
							)
						}
					: {})
			}
		}

		const cargoIdOld = randomUUID()
		const cargoIdNew = randomUUID()
		const unidadIdOld = randomUUID()
		const unidadIdNew = randomUUID()
		const cat1 = '1'
		const cat2 = '2'
		const model1 = randomUUID()
		const software1 = randomUUID()
		const osFamily1 = 'os-fam-1'
		const osFamily2 = 'os-fam-2'
		const permGroup1 = randomUUID()
		const perm1 = randomUUID()
		const device1 = randomUUID()
		const verifierUserId = randomUUID()
		const hddCapId = 'hdd-256'

		const enricher = new HistoryEnricher({
			statusRepository: mockRepo([]) as never,
			employeeRepository: mockRepo([]) as never,
			brandRepository: mockRepo([]) as never,
			categoryRepository: mockRepo([
				{ id: cat1, name: 'Computadoras' },
				{ id: cat2, name: 'Impresoras' }
			]) as never,
			modelSeriesRepository: mockRepo([{ id: model1, name: 'ThinkPad T14' }]) as never,
			hardDriveTypeRepository: mockRepo([]) as never,
			hardDriveCapacityRepository: mockRepo([{ id: hddCapId, name: '256' }]) as never,
			operatingSystemRepository: mockRepo([]) as never,
			operatingSystemArqRepository: mockRepo([]) as never,
			operatingSystemFamilyRepository: mockRepo([
				{ id: osFamily1, name: 'Windows' },
				{ id: osFamily2, name: 'Linux' }
			]) as never,
			locationRepository: mockRepo([]) as never,
			processorRepository: mockRepo([]) as never,
			deviceRepository: mockRepo([{ id: device1, serial: 'SN-DEV-01' }], false) as never,
			cargoRepository: mockRepo([
				{ id: cargoIdOld, name: 'Analista' },
				{ id: cargoIdNew, name: 'Coordinador' }
			]) as never,
			unidadRepository: mockRepo([
				{ id: unidadIdOld, name: 'Soporte' },
				{ id: unidadIdNew, name: 'Redes' }
			]) as never,
			roleRepository: mockRepo(
				[
					{ id: 1, name: 'Admin' },
					{ id: 2, name: 'Técnico' }
				],
				false
			) as never,
			userRepository: mockRepo([{ id: verifierUserId, employee: { userName: 'jdoe' } }], false) as never,
			softwareRepository: mockRepo([{ id: software1, name: 'LibreOffice' }]) as never,
			permissionRepository: mockRepo([{ id: perm1, name: 'devices:read' }]) as never,
			permissionGroupRepository: mockRepo([{ id: permGroup1, name: 'Grupo Soporte' }]) as never
		})

		const records: HistoryDto[] = [
			makeHistoryRecord({
				entityType: historyEntityTypes.EMPLOYEE,
				oldData: { cargoId: cargoIdOld, unidadId: unidadIdOld },
				newData: { cargoId: cargoIdNew, unidadId: unidadIdNew }
			}),
			makeHistoryRecord({
				entityType: historyEntityTypes.USER,
				oldData: { roleId: 2 },
				newData: { roleId: 1 }
			}),
			makeHistoryRecord({
				entityType: historyEntityTypes.ACCESS_POLICY,
				oldData: { allowedCategoryIds: null, permissionGroupIds: [] },
				newData: { allowedCategoryIds: [cat1, cat2], permissionGroupIds: [permGroup1] }
			}),
			makeHistoryRecord({
				entityType: historyEntityTypes.PERMISSION_GROUP,
				oldData: { permissions: [] },
				newData: { permissions: [perm1] }
			}),
			makeHistoryRecord({
				entityType: historyEntityTypes.SOFTWARE,
				oldData: { compatibleOsFamilies: [osFamily1] },
				newData: { compatibleOsFamilies: [osFamily1, osFamily2] }
			}),
			makeHistoryRecord({
				entityType: historyEntityTypes.MANUAL,
				oldData: { categoryIds: [], modelIds: [], softwareIds: [], operatingSystemFamilyIds: [] },
				newData: {
					categoryIds: [cat1],
					modelIds: [model1],
					softwareIds: [software1],
					operatingSystemFamilyIds: [osFamily1]
				}
			}),
			makeHistoryRecord({
				entityType: historyEntityTypes.KNOWN_ERROR,
				oldData: { verifiedByUserId: null },
				newData: { verifiedByUserId: verifierUserId }
			}),
			makeHistoryRecord({
				entityType: historyEntityTypes.SOFTWARE_ASSIGNMENT,
				action: 'UNASSIGN',
				oldData: { softwareId: software1, deviceId: device1 },
				newData: {}
			}),
			makeHistoryRecord({
				entityType: historyEntityTypes.DEVICE,
				oldData: { id: 'ignore', hardDriveCapacityId: null, memoryRamCapacity: '16' },
				newData: { id: 'ignore', hardDriveCapacityId: hddCapId, memoryRamCapacity: 16 }
			})
		]

		const enriched = await enricher.execute(records)

		expect(enriched[0].cambios).toEqual({
			cargoId: { oldValue: 'Analista', newValue: 'Coordinador' },
			unidadId: { oldValue: 'Soporte', newValue: 'Redes' }
		})
		expect(enriched[1].cambios).toEqual({
			roleId: { oldValue: 'Técnico', newValue: 'Admin' }
		})
		expect(enriched[2].cambios).toEqual({
			allowedCategoryIds: { oldValue: null, newValue: ['Computadoras', 'Impresoras'] },
			permissionGroupIds: { oldValue: [], newValue: ['Grupo Soporte'] }
		})
		expect(enriched[3].cambios).toEqual({
			permissions: { oldValue: [], newValue: ['devices:read'] }
		})
		expect(enriched[4].cambios).toEqual({
			compatibleOsFamilies: { oldValue: ['Windows'], newValue: ['Windows', 'Linux'] }
		})
		expect(enriched[5].cambios).toEqual({
			categoryIds: { oldValue: [], newValue: ['Computadoras'] },
			modelIds: { oldValue: [], newValue: ['ThinkPad T14'] },
			softwareIds: { oldValue: [], newValue: ['LibreOffice'] },
			operatingSystemFamilyIds: { oldValue: [], newValue: ['Windows'] }
		})
		expect(enriched[6].cambios).toEqual({
			verifiedByUserId: { oldValue: null, newValue: 'jdoe' }
		})
		expect(enriched[7].cambios).toEqual({
			softwareId: { oldValue: 'LibreOffice', newValue: undefined },
			deviceId: { oldValue: 'SN-DEV-01', newValue: undefined }
		})
		expect(enriched[8].cambios).toEqual({
			hardDriveCapacityId: { oldValue: null, newValue: '256 Gb' }
		})
	})
})
