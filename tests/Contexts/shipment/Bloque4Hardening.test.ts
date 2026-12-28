import { randomUUID } from 'node:crypto'
import { ShipmentCreator } from '../../../src/Contexts/Shipment/Shipment/application/ShipmentCreator'
import { ShipmentUpdater } from '../../../src/Contexts/Shipment/Shipment/application/ShipmentUpdater'
import { StatusEnum } from '../../../src/Contexts/Shipment/Shipment/domain/valueObject/ShipmentStatus'
import { ReasonEnum } from '../../../src/Contexts/Shipment/Shipment/domain/valueObject/ShipmentReason'
import { BrandAssociation } from '../../../src/Contexts/Brand/infrastructure/Sequelize/BrandAssociation'
import { SequelizeBrandRepository } from '../../../src/Contexts/Brand/infrastructure/Sequelize/SequelizeBrandRepository'
import { BrandModel } from '../../../src/Contexts/Brand/infrastructure/Sequelize/BrandSchema'
import { BrandUpdater } from '../../../src/Contexts/Brand/application/BrandUpdater'
import { SequelizeModelSeriesRepository } from '../../../src/Contexts/ModelSeries/ModelSeries/infraestructure/Sequelize/SequelizeModelSeriesRepository'
import { ModelSeriesModel } from '../../../src/Contexts/ModelSeries/ModelSeries/infraestructure/Sequelize/Schemas/ModelSeriesSchema'
import { ModelSeriesUpdater } from '../../../src/Contexts/ModelSeries/ModelSeries/application/ModelSeriesUpdater'
import { ProcessorRemover } from '../../../src/Contexts/Features/Processor/application/ProcessorRemover'
import { ProcessorUpdater } from '../../../src/Contexts/Features/Processor/application/ProcessorUpdater'
import { sequelize } from '../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { CategoryValues } from '../../../src/Contexts/Category/Category/domain/CategoryOptions'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { Criteria } from '../../../src/Contexts/Shared/domain/criteria/Criteria'
import { Filters } from '../../../src/Contexts/Shared/domain/criteria/Filters'
import { Order } from '../../../src/Contexts/Shared/domain/criteria/Order'
import { ShipmentMother } from './__mothers__/ShipmentMother'
import { DeviceMother } from './__mothers__/DeviceMother'
import type { EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import type { CacheService } from '../../../src/Contexts/Shared/domain/CacheService'
import type { JwtPayloadUser } from '../../../src/Contexts/Auth/domain/service/GenerateToken'

describe('Bloque 4 Hardening (Brand, ModelSeries, Processor, Shipment #1-#6)', () => {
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

	describe('#1 ShipmentCreator year reset, unique retry and userId on events', () => {
		it('resets sequence when year changes, retries once on unique constraint collision and attaches userId', async () => {
			const currentYear = String(new Date().getFullYear())
			const previousYear = String(new Date().getFullYear() - 1)
			const devId = randomUUID()
			const shipmentRepository = {
				findLast: jest
					.fn()
					.mockResolvedValueOnce(ShipmentMother.fromPrimitives({ shipmentCode: `ENV-${previousYear}-00099` }))
					.mockResolvedValueOnce(ShipmentMother.fromPrimitives({ shipmentCode: `ENV-${currentYear}-00001` })),
				save: jest
					.fn()
					.mockRejectedValueOnce({ name: 'SequelizeUniqueConstraintError' })
					.mockResolvedValueOnce(undefined)
			}
			const eventBus = createEventBus()
			const creator = new ShipmentCreator({
				shipmentRepository: shipmentRepository as never,
				siteRepository: { findById: jest.fn().mockImplementation(async (id: string) => ({ id })) } as never,
				employeeRepository: { findById: jest.fn().mockImplementation(async (id: string) => ({ id })) } as never,
				userRepository: { findById: jest.fn().mockResolvedValue({ id: user.sub }) } as never,
				deviceRepository: { findById: jest.fn().mockResolvedValue(DeviceMother.computer(devId)) } as never,
				eventBus
			})

			await creator.run({
				params: {
					origin: randomUUID(),
					destination: randomUUID(),
					shipmentDate: new Date(),
					deliveryDate: null,
					sentBy: user.sub,
					receivedBy: randomUUID(),
					trackingNumber: null,
					observation: 'Envío prueba',
					status: StatusEnum.PENDING,
					reason: ReasonEnum.TRANSFER,
					deviceIds: [devId],
					shipmentDevices: []
				},
				user
			})

			expect(shipmentRepository.save).toHaveBeenCalledTimes(2)
			expect(shipmentRepository.save.mock.calls[0][0].shipmentCodeValue).toBe(`ENV-${currentYear}-00001`)
			expect(shipmentRepository.save.mock.calls[1][0].shipmentCodeValue).toBe(`ENV-${currentYear}-00002`)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
			expect((eventBus.publish.mock.calls[0][0][0] as unknown as { userId: string }).userId).toBe(user.sub)
		})
	})

	describe('#2 BrandAssociation preserves combined filters and SequelizeBrandRepository uses distinct: true', () => {
		it('accumulates categoryId and mainCategoryId without overwriting and excludes join attributes', () => {
			const criteria = new Criteria(new Filters([]), Order.none(), 10, 1)
			const options = BrandAssociation.convertFilter(criteria, {
				where: { categoryId: 'cat-1', mainCategoryId: 'main-1' }
			})
			const categoryInclude = (options.include as Array<Record<string, unknown>>)[0]
			expect(categoryInclude.through).toEqual({ attributes: [] })
			expect(categoryInclude.where).toEqual({ id: 'cat-1', mainCategoryId: 'main-1' })
			expect(options.where).toEqual({})
		})

		it('passes distinct: true in SequelizeBrandRepository.searchAll', async () => {
			const spy = jest.spyOn(BrandModel, 'findAndCountAll').mockResolvedValue({ count: 0, rows: [] } as never)
			const repo = new SequelizeBrandRepository({
				cache: { getCachedData: jest.fn(({ fetchFunction }) => fetchFunction()) } as unknown as CacheService
			})

			await repo.searchAll(new Criteria(new Filters([]), Order.none(), 10, 1))
			expect(spy).toHaveBeenCalledWith(expect.objectContaining({ distinct: true }))
		})
	})

	describe('#3 ModelSeries save skips undefined processors and ModelSeriesUpdater trims name & skips unchanged processors', () => {
		it('does not call setProcessors when processors is undefined', async () => {
			const fakeTx = { commit: jest.fn(), rollback: jest.fn() }
			jest.spyOn(sequelize, 'transaction').mockResolvedValue(fakeTx as never)
			const setProcessors = jest.fn()
			jest.spyOn(ModelSeriesModel, 'upsert').mockResolvedValue([{ setProcessors }, true] as never)
			const originalModels = (sequelize as unknown as { models: Record<string, unknown> }).models

			const repo = new SequelizeModelSeriesRepository({ cache: {} as CacheService })
			Object.assign(repo as unknown as { models: Record<string, unknown> }, {
				models: {
					...originalModels,
					ModelMonitor: { upsert: jest.fn().mockResolvedValue([{}, true]) }
				}
			})

			await repo.save({
				id: randomUUID(),
				name: 'Monitor 24',
				categoryId: CategoryValues.MONITORES,
				brandId: randomUUID(),
				generic: false,
				screenSize: 24,
				hasDVI: false,
				hasHDMI: true,
				hasVGA: true
			} as never)

			expect(setProcessors).not.toHaveBeenCalled()
			expect(fakeTx.commit).toHaveBeenCalledTimes(1)
		})

		it('ModelSeriesUpdater trims name and skips processor existence check when processors are unchanged', async () => {
			const id = randomUUID()
			const procId = randomUUID()
			const modelSeriesRepository = {
				findById: jest.fn().mockResolvedValue({
					id,
					name: 'OptiPlex 7090',
					categoryId: CategoryValues.COMPUTADORAS,
					brandId: randomUUID(),
					generic: false,
					modelComputer: {
						memoryRamTypeId: '1',
						memoryRamSlotQuantity: 4,
						hasBluetooth: false,
						hasWifiAdapter: false,
						hasDVI: false,
						hasHDMI: true,
						hasVGA: true
					},
					processors: [{ id: procId }]
				}),
				findByNameAndBrand: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const processorRepository = { findByIds: jest.fn() }
			const updater = new ModelSeriesUpdater({
				modelSeriesRepository: modelSeriesRepository as never,
				inputTypeRepository: {} as never,
				memoryRamTypeRepository: {} as never,
				processorRepository: processorRepository as never,
				eventBus: createEventBus()
			})

			await updater.run({
				id,
				params: { name: '  OptiPlex 7090 Micro  ', processors: [procId] } as never
			})

			expect(modelSeriesRepository.findByNameAndBrand).toHaveBeenCalledWith(
				'OptiPlex 7090 Micro',
				expect.any(String)
			)
			expect(processorRepository.findByIds).not.toHaveBeenCalled()
			expect(modelSeriesRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ name: 'OptiPlex 7090 Micro' })
			)
		})
	})

	describe('#4 ProcessorRemover blocks deletion with 409 when dependencies exist', () => {
		it('throws 409 for computers or models and removes when unassigned', async () => {
			const id = randomUUID()
			const eventBus = createEventBus()
			const processorRepository = {
				findById: jest.fn().mockResolvedValue({
					id,
					productCollection: 'Intel Core i5',
					numberModel: '12400',
					name: 'Intel Core i5-12400',
					cores: 6,
					threads: true,
					frequency: '2.5 GHz'
				}),
				countDependencies: jest.fn().mockResolvedValueOnce({ computers: 3, models: 0 }),
				remove: jest.fn().mockResolvedValue(undefined)
			}
			const remover = new ProcessorRemover({ processorRepository: processorRepository as never, eventBus })

			await expect(remover.run({ id })).rejects.toMatchObject({ statusCode: 409 })
			expect(processorRepository.remove).not.toHaveBeenCalled()

			processorRepository.countDependencies.mockResolvedValueOnce({ computers: 0, models: 2 })
			await expect(remover.run({ id })).rejects.toMatchObject({ statusCode: 409 })
			expect(processorRepository.remove).not.toHaveBeenCalled()

			processorRepository.countDependencies.mockResolvedValueOnce({ computers: 0, models: 0 })
			await remover.run({ id })
			expect(processorRepository.remove).toHaveBeenCalledWith(id)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})
	})

	describe('#5 BrandUpdater and ProcessorUpdater trim values and avoid redundant checks', () => {
		it('BrandUpdater trims name and skips category check when categories did not change', async () => {
			const id = randomUUID()
			const catId = randomUUID()
			const brandRepository = {
				findById: jest.fn().mockResolvedValue({ id, name: 'Dell', categories: [{ id: catId, name: 'PCs' }] }),
				findByName: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const categoryRepository = { findByIds: jest.fn() }
			const updater = new BrandUpdater({
				brandRepository: brandRepository as never,
				categoryRepository: categoryRepository as never,
				eventBus: createEventBus()
			})

			await updater.run({ id, params: { name: '  Dell Inc  ', categories: [catId, catId] } })

			expect(brandRepository.findByName).toHaveBeenCalledWith('Dell Inc')
			expect(categoryRepository.findByIds).not.toHaveBeenCalled()
			expect(brandRepository.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Dell Inc' }))
		})

		it('ProcessorUpdater validates uniqueness before pushing changes and trims numberModel', async () => {
			const id = randomUUID()
			const processorRepository = {
				findById: jest.fn().mockResolvedValue({
					id,
					productCollection: 'Core i5',
					numberModel: '12400',
					name: 'Core i5-12400',
					cores: 6,
					threads: true,
					frequency: '2.5 GHz'
				}),
				searchByNumberModel: jest.fn().mockResolvedValue({ id: randomUUID() }),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const updater = new ProcessorUpdater({
				processorRepository: processorRepository as never,
				eventBus: createEventBus()
			})

			await expect(updater.run({ id, params: { numberModel: '  12600  ' } })).rejects.toThrow()
			expect(processorRepository.searchByNumberModel).toHaveBeenCalledWith('12600')
			expect(processorRepository.save).not.toHaveBeenCalled()
		})
	})

	describe('#6 ShipmentUpdater validates destination !== origin and attaches userId to events', () => {
		it('rejects destination equal to origin and attaches userId when delivering', async () => {
			const origin = randomUUID()
			const dto = ShipmentMother.fromPrimitives({
				origin,
				status: StatusEnum.PENDING,
				shipmentDate: new Date(Date.now() - 5000)
			})
			const shipmentRepository = {
				findById: jest.fn().mockResolvedValue(dto),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const eventBus = createEventBus()
			const updater = new ShipmentUpdater({
				shipmentRepository: shipmentRepository as never,
				siteRepository: { findById: jest.fn().mockResolvedValue({ id: origin }) } as never,
				employeeRepository: { findById: jest.fn().mockResolvedValue({ id: randomUUID() }) } as never,
				eventBus
			})

			await expect(updater.run({ id: dto.id, params: { destination: origin }, user })).rejects.toThrow(
				InvalidArgumentError
			)
			expect(shipmentRepository.save).not.toHaveBeenCalled()

			await updater.run({
				id: dto.id,
				params: { status: StatusEnum.DELIVERED, deliveryDate: new Date(), receivedBy: randomUUID() },
				user
			})

			expect(eventBus.publish).toHaveBeenCalledTimes(1)
			expect((eventBus.publish.mock.calls[0][0][0] as unknown as { userId: string }).userId).toBe(user.sub)
		})
	})
})
