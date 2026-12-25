import { randomUUID } from 'node:crypto'
import { Op } from 'sequelize'
import { DeviceUpdater } from '../../../src/Contexts/Device/Device/application/DeviceUpdater'
import { DeviceRemover } from '../../../src/Contexts/Device/Device/application/DeviceRemover'
import { DevicesFinderAll } from '../../../src/Contexts/Device/Device/application/DeviceFinderAll'
import { DeviceRemovedDomainEvent } from '../../../src/Contexts/Device/Device/domain/event/DeviceRemovedDomainEvent'
import { SequelizeDeviceRepository } from '../../../src/Contexts/Device/Device/infrastructure/sequelize/SequelizeDeviceRepository'
import { DeviceModel } from '../../../src/Contexts/Device/Device/infrastructure/sequelize/schema/DeviceSchema'
import { sequelize } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { CreateHistoryOnDeviceChanged } from '../../../src/Contexts/History/application/CreateHistoryOnDeviceChanged'
import { HistoryAssociation } from '../../../src/Contexts/History/infrastructure/sequelize/HistoryAssociation'
import { HistoryEnricher } from '../../../src/Contexts/History/domain/service/HistoryEnricher'
import { historyEntityTypes } from '../../../src/Contexts/History/domain/valueObject/HistoryEntityType'
import { StatusOptions } from '../../../src/Contexts/Device/Status/domain/StatusOptions'
import { CategoryValues } from '../../../src/Contexts/Category/Category/domain/CategoryOptions'
import { TypeOfSiteList } from '../../../src/Contexts/Location/TypeOfSite/domain/TypeOfSiteList'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { Criteria } from '../../../src/Contexts/Shared/domain/criteria/Criteria'
import { Filters } from '../../../src/Contexts/Shared/domain/criteria/Filters'
import { Order } from '../../../src/Contexts/Shared/domain/criteria/Order'
import { Operator } from '../../../src/Contexts/Shared/domain/criteria/FilterOperator'
import type { JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'
import type { EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import type { CacheService } from '../../../src/Contexts/Shared/domain/CacheService'
import type { UnidadRepository } from '../../../src/Contexts/employee/Unidad/domain/repository/UnidadRepository'

describe('Bloque 2 Hardening (Device + History #1-#7)', () => {
	const user: JwtPayloadUser = {
		sub: randomUUID(),
		employeeId: randomUUID(),
		passwordChangeAt: new Date(),
		passwordNeverExpires: true,
		roleId: '1',
		cargoId: randomUUID(),
		unidadId: randomUUID(),
		iat: 0,
		iss: 'SoporteTecnicoBNC'
	}

	const createEventBus = (): jest.Mocked<EventBus> =>
		({
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		}) as unknown as jest.Mocked<EventBus>

	afterEach(() => {
		jest.restoreAllMocks()
	})

	describe('#1 DeviceUpdater uniqueness checks', () => {
		it('passes excludeId to computerName uniqueness check and revalidates serial with target brandId/categoryId', async () => {
			const id = randomUUID()
			const oldBrandId = randomUUID()
			const newBrandId = randomUUID()
			const modelId = randomUUID()
			const locationId = randomUUID()
			const employeeId = randomUUID()
			const storedComputer = {
				id,
				serial: 'LAP-001',
				activo: 'ACT-001',
				statusId: StatusOptions.INUSE,
				categoryId: CategoryValues.LAPTOPS,
				brandId: oldBrandId,
				modelId,
				employeeId,
				locationId,
				observation: '',
				stockNumber: null,
				parentDeviceId: null,
				version: 1,
				computer: {
					computerName: 'PC-OLD',
					processorId: randomUUID(),
					memoryRam: [8],
					memoryRamCapacity: 8,
					hardDriveCapacityId: '1',
					hardDriveTypeId: '1',
					operatingSystemId: '1',
					operatingSystemArqId: '1',
					macAddress: null,
					ipAddress: '10.0.0.10'
				}
			}

			const deviceRepository = {
				findById: jest.fn().mockResolvedValue(storedComputer),
				findByParentDeviceId: jest.fn().mockResolvedValue([]),
				findByIds: jest.fn().mockResolvedValue([]),
				searchBySerialAndBrand: jest.fn().mockResolvedValue(null),
				searchByActivo: jest.fn().mockResolvedValue(null),
				searchByComputerName: jest.fn().mockResolvedValue({ id }),
				save: jest.fn().mockResolvedValue(undefined)
			}

			const updater = new DeviceUpdater({
				deviceRepository: deviceRepository as never,
				employeeRepository: { findById: jest.fn().mockResolvedValue({ id: employeeId }) } as never,
				hardDriveCapacityRepository: { findById: jest.fn() } as never,
				hardDriveTypeRepository: { findById: jest.fn() } as never,
				operatingSystemRepository: { findById: jest.fn() } as never,
				operatingSystemArqRepository: { findById: jest.fn() } as never,
				processorRepository: { findById: jest.fn() } as never,
				statusRepository: { findById: jest.fn().mockResolvedValue({ id: StatusOptions.INUSE }) } as never,
				locationRepository: {
					findById: jest.fn().mockResolvedValue({ id: locationId, typeOfSiteId: TypeOfSiteList.TORRE })
				} as never,
				modelSeriesRepository: {
					findById: jest.fn().mockResolvedValue({ id: modelId, generic: false }),
					searchByModelSeriesIdAndBrandIdAndCategoryId: jest.fn().mockResolvedValue({ generic: false })
				} as never,
				eventBus: createEventBus(),
				userAuthorizationService: {
					ensureCategoryAccess: jest.fn().mockResolvedValue(undefined),
					hasPermission: jest.fn().mockResolvedValue(true)
				} as never
			})

			await updater.run({
				id,
				params: {
					computerName: 'PC-NEW',
					brandId: newBrandId,
					categoryId: CategoryValues.COMPUTADORAS,
					version: 1
				} as never,
				user
			})

			// Must not fail when searchByComputerName returns the same device id (excludeId passed)
			expect(deviceRepository.searchByComputerName).toHaveBeenCalledWith('PC-NEW')
			// Must revalidate serial under target brandId + categoryId
			expect(deviceRepository.searchBySerialAndBrand).toHaveBeenCalledWith(
				'LAP-001',
				newBrandId,
				CategoryValues.COMPUTADORAS
			)
			expect(deviceRepository.save).toHaveBeenCalledTimes(1)
		})
	})

	describe('#2 DeviceRemover dependencies + audit event + CreateHistoryOnDeviceChanged', () => {
		const buildStoredDevice = (id: string) => ({
			id,
			serial: 'DEV-001',
			activo: 'ACT-001',
			statusId: StatusOptions.INUSE,
			categoryId: CategoryValues.MONITORES,
			brandId: randomUUID(),
			modelId: randomUUID(),
			employeeId: null,
			locationId: randomUUID(),
			observation: '',
			stockNumber: null,
			parentDeviceId: null,
			version: 0
		})

		it('requires user.sub and blocks deletion with 409 when dependencies exist', async () => {
			const id = randomUUID()
			const deviceRepository = {
				findById: jest.fn().mockResolvedValue(buildStoredDevice(id)),
				countDependencies: jest.fn(),
				remove: jest.fn().mockResolvedValue(undefined)
			}
			const eventBus = createEventBus()
			const remover = new DeviceRemover({ deviceRepository: deviceRepository as never, eventBus })

			await expect(remover.run({ id })).rejects.toThrow(InvalidArgumentError)

			deviceRepository.countDependencies.mockResolvedValueOnce({
				peripherals: 1,
				softwareAssignments: 0,
				todos: 0
			})
			await expect(remover.run({ id, user })).rejects.toMatchObject({ statusCode: 409 })

			deviceRepository.countDependencies.mockResolvedValueOnce({
				peripherals: 0,
				softwareAssignments: 2,
				todos: 0
			})
			await expect(remover.run({ id, user })).rejects.toMatchObject({ statusCode: 409 })

			deviceRepository.countDependencies.mockResolvedValueOnce({
				peripherals: 0,
				softwareAssignments: 0,
				todos: 1
			})
			await expect(remover.run({ id, user })).rejects.toMatchObject({ statusCode: 409 })

			expect(deviceRepository.remove).not.toHaveBeenCalled()
		})

		it('attaches userId to DeviceRemovedDomainEvent and audits DELETE with deviceId: null', async () => {
			const id = randomUUID()
			const deviceRepository = {
				findById: jest.fn().mockResolvedValue(buildStoredDevice(id)),
				countDependencies: jest.fn().mockResolvedValue({
					peripherals: 0,
					softwareAssignments: 0,
					todos: 0
				}),
				remove: jest.fn().mockResolvedValue(undefined)
			}
			const eventBus = createEventBus()
			const remover = new DeviceRemover({ deviceRepository: deviceRepository as never, eventBus })

			await remover.run({ id, user })

			expect(eventBus.publish).toHaveBeenCalledTimes(1)
			const publishedEvent = eventBus.publish.mock.calls[0][0][0] as DeviceRemovedDomainEvent
			expect(publishedEvent).toBeInstanceOf(DeviceRemovedDomainEvent)
			expect((publishedEvent as unknown as { userId: string }).userId).toBe(user.sub)

			const historyCreator = { run: jest.fn().mockResolvedValue(undefined) }
			const subscriber = new CreateHistoryOnDeviceChanged({ historyCreator: historyCreator as never })
			expect(subscriber.subscribedTo()).toContain(DeviceRemovedDomainEvent)

			await subscriber.on(publishedEvent)
			expect(historyCreator.run).toHaveBeenCalledWith(
				expect.objectContaining({
					entityType: historyEntityTypes.DEVICE,
					entityId: id,
					deviceId: null,
					userId: user.sub,
					employeeId: null,
					action: 'DELETE',
					newData: {},
					oldData: { serial: 'DEV-001', activo: 'ACT-001' }
				})
			)
		})
	})

	describe('#3 HistoryAssociation partial date filters', () => {
		const dummyCriteria = new Criteria(new Filters([]), Order.none(), 10, 1)

		it('handles startDate only, endDate only, and both without leaving orphan keys', () => {
			const startOnly = HistoryAssociation.converFilter(dummyCriteria, {
				where: { startDate: { [Op.gte]: '2026-01-01' } }
			})
			expect(startOnly.where).toEqual({ createdAt: { [Op.gte]: '2026-01-01' } })

			const endOnly = HistoryAssociation.converFilter(dummyCriteria, {
				where: { endDate: { [Op.lte]: '2026-12-31' } }
			})
			expect(endOnly.where).toEqual({ createdAt: { [Op.lte]: '2026-12-31' } })

			const both = HistoryAssociation.converFilter(dummyCriteria, {
				where: {
					startDate: { [Op.gte]: '2026-01-01' },
					endDate: { [Op.lte]: '2026-12-31' }
				}
			})
			expect(both.where).toEqual({
				createdAt: { [Op.gte]: '2026-01-01', [Op.lte]: '2026-12-31' }
			})
		})
	})

	describe('#4 SequelizeDeviceRepository cleans orphan subtables on category change', () => {
		it('destroys DeviceComputer row when category changes from LAPTOPS to MONITORES', async () => {
			const fakeTx = { commit: jest.fn(), rollback: jest.fn() }
			jest.spyOn(sequelize, 'transaction').mockResolvedValue(fakeTx as never)
			jest.spyOn(DeviceModel, 'findByPk').mockResolvedValue({
				id: 'dev-1',
				version: 2,
				categoryId: CategoryValues.LAPTOPS
			} as never)
			jest.spyOn(DeviceModel, 'update').mockResolvedValue([1] as never)

			const originalModels = (sequelize as unknown as { models: Record<string, unknown> }).models
			const deviceComputerDestroy = jest.fn().mockResolvedValue(1)
			const deviceComputerUpsert = jest.fn().mockResolvedValue([{}, true])
			const deviceHardDriveDestroy = jest.fn().mockResolvedValue(0)
			const devicePrinterDestroy = jest.fn().mockResolvedValue(0)

			const repo = new SequelizeDeviceRepository({
				cache: {} as CacheService,
				unidadRepository: {} as UnidadRepository
			})
			Object.assign(repo as unknown as { models: Record<string, unknown> }, {
				models: {
					...originalModels,
					DeviceComputer: { destroy: deviceComputerDestroy, upsert: deviceComputerUpsert },
					DeviceHardDrive: { destroy: deviceHardDriveDestroy, upsert: jest.fn() },
					DevicePrinter: { destroy: devicePrinterDestroy, upsert: jest.fn() }
				}
			})

			await repo.save({
				id: randomUUID(),
				serial: 'SN-1',
				activo: 'ACT-1',
				statusId: StatusOptions.INUSE,
				categoryId: CategoryValues.MONITORES,
				brandId: randomUUID(),
				modelId: randomUUID(),
				employeeId: randomUUID(),
				locationId: randomUUID(),
				observation: '',
				stockNumber: null,
				parentDeviceId: null,
				version: 2
			})

			expect(deviceComputerDestroy).toHaveBeenCalledTimes(1)
			expect(deviceComputerUpsert).not.toHaveBeenCalled()
			expect(fakeTx.commit).toHaveBeenCalledTimes(1)
		})
	})

	describe('#5 Atomic parent + peripheral transaction in DeviceUpdater', () => {
		it('runs parent and peripheral saves in one transaction and skips publishing events if peripheral save fails', async () => {
			const parentId = randomUUID()
			const childId = randomUUID()
			const employeeId = randomUUID()
			const oldLocationId = randomUUID()
			const newLocationId = randomUUID()
			const modelId = randomUUID()

			const parentDto = {
				id: parentId,
				serial: 'PC-1',
				activo: 'ACT-PC',
				statusId: StatusOptions.INUSE,
				categoryId: CategoryValues.COMPUTADORAS,
				brandId: randomUUID(),
				modelId,
				employeeId,
				locationId: oldLocationId,
				observation: '',
				stockNumber: null,
				parentDeviceId: null,
				version: 1,
				computer: {
					computerName: 'HOST-1',
					processorId: randomUUID(),
					memoryRam: [16],
					memoryRamCapacity: 16,
					hardDriveCapacityId: '1',
					hardDriveTypeId: '1',
					operatingSystemId: '1',
					operatingSystemArqId: '1',
					macAddress: null,
					ipAddress: '10.0.0.20'
				}
			}
			const childDto = {
				id: childId,
				serial: 'MON-1',
				activo: 'ACT-MON',
				statusId: StatusOptions.INUSE,
				categoryId: CategoryValues.MONITORES,
				brandId: randomUUID(),
				modelId,
				employeeId,
				locationId: oldLocationId,
				observation: '',
				stockNumber: null,
				parentDeviceId: parentId,
				version: 0
			}

			const fakeTx = { id: 'tx-1' }
			const saveMock = jest
				.fn()
				.mockResolvedValueOnce(undefined) // parent save succeeds inside tx
				.mockRejectedValueOnce(new Error('DB failure on peripheral')) // child save fails
			const runInTransaction = jest.fn(async (work: (tx: unknown) => Promise<unknown>) => work(fakeTx))
			const eventBus = createEventBus()

			const updater = new DeviceUpdater({
				deviceRepository: {
					findById: jest.fn().mockResolvedValue(parentDto),
					findByParentDeviceId: jest.fn().mockResolvedValue([childDto]),
					findByIds: jest.fn().mockResolvedValue([childDto]),
					searchBySerialAndBrand: jest.fn().mockResolvedValue(null),
					searchByActivo: jest.fn().mockResolvedValue(null),
					searchByComputerName: jest.fn().mockResolvedValue(null),
					save: saveMock,
					runInTransaction
				} as never,
				employeeRepository: { findById: jest.fn().mockResolvedValue({ id: employeeId }) } as never,
				hardDriveCapacityRepository: { findById: jest.fn() } as never,
				hardDriveTypeRepository: { findById: jest.fn() } as never,
				operatingSystemRepository: { findById: jest.fn() } as never,
				operatingSystemArqRepository: { findById: jest.fn() } as never,
				processorRepository: { findById: jest.fn() } as never,
				statusRepository: { findById: jest.fn().mockResolvedValue({ id: StatusOptions.INUSE }) } as never,
				locationRepository: {
					findById: jest.fn().mockResolvedValue({ id: newLocationId, typeOfSiteId: TypeOfSiteList.TORRE })
				} as never,
				modelSeriesRepository: {
					findById: jest.fn().mockResolvedValue({ id: modelId, generic: false })
				} as never,
				eventBus
			})

			await expect(
				updater.run({ id: parentId, params: { locationId: newLocationId, version: 1 }, user })
			).rejects.toThrow('DB failure on peripheral')

			expect(runInTransaction).toHaveBeenCalledTimes(1)
			expect(saveMock).toHaveBeenCalledTimes(2)
			expect(saveMock.mock.calls[0][1]).toBe(fakeTx)
			expect(saveMock.mock.calls[1][1]).toBe(fakeTx)
			expect(eventBus.publish).not.toHaveBeenCalled()
		})
	})

	describe('#6 HistoryEnricher resilience and non-mutating sortAndFormat', () => {
		it('does not mutate input array in sortAndFormat and survives findById errors in fetchNames', async () => {
			const enricher = new HistoryEnricher({
				statusRepository: {
					findById: jest.fn().mockRejectedValue(new Error('invalid uuid'))
				} as never,
				employeeRepository: {} as never,
				brandRepository: {} as never,
				categoryRepository: {} as never,
				modelSeriesRepository: {} as never,
				hardDriveTypeRepository: {} as never,
				hardDriveCapacityRepository: {} as never,
				operatingSystemRepository: {} as never,
				operatingSystemArqRepository: {} as never,
				locationRepository: {} as never,
				processorRepository: {} as never,
				deviceRepository: {} as never
			})

			const older = { createdAt: '2026-01-01T00:00:00.000Z' }
			const newer = { createdAt: '2026-12-01T00:00:00.000Z' }
			const original = [older, newer]
			const sorted = enricher.sortAndFormat(original)

			expect(original[0]).toBe(older)
			expect(sorted[0].createdAt).toBe(newer.createdAt)

			const result = await enricher.execute([
				{
					id: randomUUID(),
					entityType: historyEntityTypes.DEVICE,
					entityId: randomUUID(),
					deviceId: null,
					userId: null,
					employeeId: null,
					action: 'UPDATE',
					oldData: { statusId: 'bad-id' },
					newData: { statusId: 'still-bad-id' },
					createdAt: new Date()
				} as never
			])
			expect(result).toHaveLength(1)
			expect(result[0].cambios).toEqual({
				statusId: { oldValue: 'bad-id', newValue: 'still-bad-id' }
			})
		})
	})

	describe('#7 DevicesFinderAll ABAC defense in depth', () => {
		it('scopes criteria using userAuthorizationService when user is provided', async () => {
			const deviceRepository = {
				searchAll: jest.fn().mockResolvedValue({ data: [], total: 0 })
			}
			const scopedCriteria = new Criteria(
				new Filters([
					{
						field: { value: 'categoryId' },
						operator: { value: Operator.IN },
						value: { value: 'routers' },
						toPrimitives: () => ({ field: 'categoryId', operator: Operator.IN, value: 'routers' })
					} as never
				]),
				Order.none(),
				10,
				1
			)
			const userAuthorizationService = {
				scopeCriteriaByCategories: jest.fn().mockResolvedValue({ criteria: scopedCriteria, isEmpty: false })
			}
			const finderAll = new DevicesFinderAll({
				deviceRepository: deviceRepository as never,
				userAuthorizationService: userAuthorizationService as never
			})

			await finderAll.run(new Criteria(new Filters([]), Order.none(), 10, 1), user)

			expect(userAuthorizationService.scopeCriteriaByCategories).toHaveBeenCalledTimes(1)
			expect(deviceRepository.searchAll).toHaveBeenCalledWith(scopedCriteria)
		})
	})
})
