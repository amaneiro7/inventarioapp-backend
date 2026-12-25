import { randomUUID } from 'node:crypto'

jest.mock('p-limit', () => ({
	__esModule: true,
	default:
		() =>
		<T>(fn: () => T) =>
			fn()
}))

import { SiteUpdater } from '../../../src/Contexts/Location/Site/application/SiteUpdater'
import { SequelizeLocationMonitoringRepository } from '../../../src/Contexts/Location/LocationMonitoring/infra/sequelize/SequelizeLocationMonitoringRepository'
import { LocationMonitoringModel } from '../../../src/Contexts/Location/LocationMonitoring/infra/sequelize/LocationMonitoringSchema'
import { SequelizeLocationRepository } from '../../../src/Contexts/Location/Location/infrastructure/sequelize/SequelizeLocationRepository'
import { LocationModel } from '../../../src/Contexts/Location/Location/infrastructure/sequelize/LocationSchema'
import { LocationUpdater } from '../../../src/Contexts/Location/Location/application/LocationUpdater'
import { LocationCreator } from '../../../src/Contexts/Location/Location/application/LocationCreator'
import { LocationUpdatedDomainEvent } from '../../../src/Contexts/Location/Location/domain/event/LocationUpdatedDomainEvent'
import { CityUpdater } from '../../../src/Contexts/Location/City/application/CityUpdater'
import { ISPLinkUpdater } from '../../../src/Contexts/Location/ISPLinks/application/ISPLinkUpdater'
import { TypeOfSiteList } from '../../../src/Contexts/Location/TypeOfSite/domain/TypeOfSiteList'
import { LocationStatusOptions } from '../../../src/Contexts/Location/LocationStatus/domain/LocationStatusOptions'
import { AgencyClassificationEnum } from '../../../src/Contexts/Location/Location/domain/valueObject/AgencyClassification'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { Criteria } from '../../../src/Contexts/Shared/domain/criteria/Criteria'
import { Filters } from '../../../src/Contexts/Shared/domain/criteria/Filters'
import { Order } from '../../../src/Contexts/Shared/domain/criteria/Order'
import type { EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'
import type { CacheService } from '../../../src/Contexts/Shared/domain/CacheService'

describe('Bloque 3 Hardening (Location #1-#6)', () => {
	const createEventBus = (): jest.Mocked<EventBus> =>
		({
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		}) as unknown as jest.Mocked<EventBus>

	afterEach(() => {
		jest.restoreAllMocks()
	})

	describe('#1 SiteUpdater saves before publishing events and trims fields', () => {
		it('persists before publishing and skips publish when save fails', async () => {
			const id = randomUUID()
			const cityId = randomUUID()
			const callOrder: string[] = []
			const siteRepository = {
				findById: jest.fn().mockResolvedValue({
					id,
					name: 'Torre A',
					address: 'Av. Principal El Rosal 100',
					cityId
				}),
				findByName: jest.fn().mockResolvedValue(null),
				save: jest.fn(async () => {
					callOrder.push('save')
				})
			}
			const eventBus = {
				publish: jest.fn(async () => {
					callOrder.push('publish')
				}),
				addSubscribers: jest.fn()
			}
			const updater = new SiteUpdater({
				siteRepository: siteRepository as never,
				eventBus: eventBus as never
			})

			await updater.run({
				id,
				params: { name: '  Torre B  ', address: '  Av. Principal El Rosal 200  ' }
			})

			expect(callOrder).toEqual(['save', 'publish'])
			expect(siteRepository.findByName).toHaveBeenCalledWith('Torre B')
			expect(siteRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ name: 'Torre B', address: 'Av. Principal El Rosal 200' })
			)

			siteRepository.save.mockRejectedValueOnce(new Error('DB error'))
			eventBus.publish.mockClear()

			await expect(updater.run({ id, params: { name: 'Torre C' } })).rejects.toThrow('DB error')
			expect(eventBus.publish).not.toHaveBeenCalled()
		})
	})

	describe('#2 LocationMonitoringService invalidates locationId cache before reading', () => {
		it('invalidates { locationId } before calling findByLocationId and updates monitoredItems', async () => {
			const locationId = randomUUID()
			const monitoringId = randomUUID()
			const order: string[] = []
			const repo = {
				invalidate: jest.fn(async (params: unknown) => {
					order.push(`invalidate:${JSON.stringify(params)}`)
				}),
				findByLocationId: jest.fn(async () => {
					order.push('findByLocationId')
					return {
						id: monitoringId,
						locationId,
						status: 'ONLINE',
						location: {
							locationStatusId: LocationStatusOptions.OPERATIONAL,
							subnet: '10.10.20.0'
						}
					}
				})
			}
			// eslint-disable-next-line @typescript-eslint/no-require-imports
			const { LocationMonitoringService } =
				require('../../../src/Contexts/Location/LocationMonitoring/application/LocationMonitoringService') as typeof import('../../../src/Contexts/Location/LocationMonitoring/application/LocationMonitoringService')
			const service = new LocationMonitoringService({
				locationMonitoringRepository: repo as never,
				locationMonitoringUptimeRepository: {} as never,
				logger: { info: jest.fn(), error: jest.fn(), warn: jest.fn(), debug: jest.fn() } as never,
				pingLogger: {} as never,
				pingService: {} as never,
				settingsFinder: {} as never
			})

			await service.syncFromLocationChange(locationId)

			expect(order[0]).toBe(`invalidate:${JSON.stringify({ locationId })}`)
			expect(order[1]).toBe('findByLocationId')
			expect(order[2]).toBe(`invalidate:${JSON.stringify({ id: monitoringId, locationId })}`)
		})
	})

	describe('#3 SequelizeLocationRepository uses distinct: true in findAndCountAll', () => {
		it('passes distinct: true in both searchAll and matching', async () => {
			const findAndCountAllSpy = jest
				.spyOn(LocationModel, 'findAndCountAll')
				.mockResolvedValue({ rows: [], count: 0 } as never)
			const cache = {
				getCachedData: jest.fn(({ fetchFunction }) => fetchFunction())
			} as unknown as CacheService
			const repo = new SequelizeLocationRepository({ cache })
			const criteria = new Criteria(new Filters([]), Order.none(), 10, 1)

			await repo.searchAll(criteria)
			await repo.matching(criteria)

			expect(findAndCountAllSpy).toHaveBeenCalledTimes(2)
			expect(findAndCountAllSpy.mock.calls[0][0]).toEqual(expect.objectContaining({ distinct: true }))
			expect(findAndCountAllSpy.mock.calls[1][0]).toEqual(expect.objectContaining({ distinct: true }))
		})
	})

	describe('#4 Location consistency rules, ISP link diff and single consolidated update event', () => {
		const buildUpdater = (storedOverrides: Record<string, unknown> = {}) => {
			const id = randomUUID()
			const siteId = randomUUID()
			const stored = {
				id,
				name: 'Agencia Principal',
				typeOfSiteId: TypeOfSiteList.AGENCIA,
				siteId,
				subnet: '10.40.10.0',
				locationStatusId: '1',
				agencyClassification: AgencyClassificationEnum.A,
				ispLinks: [],
				version: 1,
				...storedOverrides
			}
			const locationRepository = {
				findById: jest.fn().mockResolvedValue(stored),
				findByName: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const ispLinkRepository = {
				findByIds: jest.fn().mockImplementation(async (ids: string[]) => ids.map(linkId => ({ id: linkId })))
			}
			const eventBus = createEventBus()
			const updater = new LocationUpdater({
				locationRepository: locationRepository as never,
				typeOfSiteRepository: { findById: jest.fn().mockResolvedValue({ id: '1' }) } as never,
				siteRepository: { findById: jest.fn().mockResolvedValue({ id: siteId }) } as never,
				locationStatusRepository: { findById: jest.fn().mockResolvedValue({ id: '1' }) } as never,
				ispLinkRepository: ispLinkRepository as never,
				eventBus
			})
			return { id, stored, locationRepository, ispLinkRepository, eventBus, updater }
		}

		it('blocks changing to ALMACEN while keeping subnet, and allows when subnet is cleared to null', async () => {
			const { id, updater, locationRepository } = buildUpdater({
				typeOfSiteId: TypeOfSiteList.AGENCIA,
				subnet: '10.40.10.0'
			})

			await expect(
				updater.run({ id, params: { typeOfSiteId: TypeOfSiteList.ALMACEN, version: 1 } })
			).rejects.toThrow(InvalidArgumentError)
			expect(locationRepository.save).not.toHaveBeenCalled()

			await updater.run({
				id,
				params: { typeOfSiteId: TypeOfSiteList.ALMACEN, subnet: null, version: 1 }
			})
			expect(locationRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					typeOfSiteId: TypeOfSiteList.ALMACEN,
					subnet: null,
					agencyClassification: null,
					isplinks: []
				})
			)
		})

		it('blocks changing to AGENCIA without agencyClassification', async () => {
			const { id, updater, locationRepository } = buildUpdater({
				typeOfSiteId: TypeOfSiteList.TORRE,
				agencyClassification: null,
				subnet: '10.40.20.0'
			})

			await expect(
				updater.run({ id, params: { typeOfSiteId: TypeOfSiteList.AGENCIA, version: 1 } })
			).rejects.toThrow(InvalidArgumentError)
			expect(locationRepository.save).not.toHaveBeenCalled()
		})

		it('skips save and event when isplinks ids are identical and emits one consolidated LocationUpdatedDomainEvent when changed', async () => {
			const isp1 = randomUUID()
			const isp2 = randomUUID()
			const isp3 = randomUUID()
			const { id, updater, locationRepository, ispLinkRepository, eventBus } = buildUpdater({
				ispLinks: [{ id: isp1 }, { id: isp2 }]
			})

			await updater.run({ id, params: { isplinks: [isp2, isp1, isp1], version: 1 } })
			expect(ispLinkRepository.findByIds).not.toHaveBeenCalled()
			expect(locationRepository.save).not.toHaveBeenCalled()
			expect(eventBus.publish).not.toHaveBeenCalled()

			await updater.run({
				id,
				params: {
					isplinks: [isp1, isp3],
					agencyClassification: AgencyClassificationEnum.B,
					version: 1
				}
			})

			expect(locationRepository.save).toHaveBeenCalledTimes(1)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
			const publishedEvents = eventBus.publish.mock.calls[0][0]
			const updateEvents = publishedEvents.filter(e => e instanceof LocationUpdatedDomainEvent)
			expect(updateEvents).toHaveLength(1)
		})
	})

	describe('#5 Normalization (.trim) and deduplication in LocationCreator, CityUpdater and ISPLinkUpdater', () => {
		it('LocationCreator trims name and deduplicates isplinks before ensureExist', async () => {
			const isp1 = randomUUID()
			const siteId = randomUUID()
			const locationRepository = { save: jest.fn(), findByName: jest.fn().mockResolvedValue(null) }
			const ispLinkRepository = { findByIds: jest.fn().mockResolvedValue([{ id: isp1 }]) }
			const creator = new LocationCreator({
				locationRepository: locationRepository as never,
				typeOfSiteRepository: {
					findById: jest.fn().mockResolvedValue({ id: TypeOfSiteList.AGENCIA })
				} as never,
				siteRepository: { findById: jest.fn().mockResolvedValue({ id: siteId }) } as never,
				locationStatusRepository: { findById: jest.fn().mockResolvedValue({ id: '1' }) } as never,
				ispLinkRepository: ispLinkRepository as never,
				eventBus: createEventBus()
			})

			await creator.run({
				name: '  Agencia Este  ',
				typeOfSiteId: TypeOfSiteList.AGENCIA,
				siteId,
				subnet: '10.50.10.0',
				locationStatusId: '1',
				agencyClassification: AgencyClassificationEnum.C,
				isplinks: [isp1, isp1]
			})

			expect(locationRepository.findByName).toHaveBeenCalledWith('Agencia Este')
			expect(ispLinkRepository.findByIds).toHaveBeenCalledWith([isp1])
			expect(locationRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ name: 'Agencia Este', isplinks: [isp1] })
			)
		})

		it('CityUpdater and ISPLinkUpdater trim name before uniqueness check and save', async () => {
			const cityId = randomUUID()
			const stateId = randomUUID()
			const newStateId = randomUUID()
			const cityRepo = {
				findById: jest.fn().mockResolvedValue({ id: cityId, name: 'Caracas', stateId }),
				findByName: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const cityUpdater = new CityUpdater({
				cityRepository: cityRepo as never,
				stateRepository: { findById: jest.fn().mockResolvedValue({ id: newStateId }) } as never,
				eventBus: createEventBus()
			})
			await cityUpdater.run({ id: cityId, params: { name: '  Valencia  ', stateId: newStateId } })
			expect(cityRepo.findByName).toHaveBeenCalledWith('Valencia')
			expect(cityRepo.save).toHaveBeenCalledWith(
				expect.objectContaining({ name: 'Valencia', stateId: newStateId })
			)

			const ispId = randomUUID()
			const ispRepo = {
				findById: jest.fn().mockResolvedValue({ id: ispId, name: 'CANTV', locations: [] }),
				findByName: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const ispUpdater = new ISPLinkUpdater({
				ispLinkRepository: ispRepo as never,
				eventBus: createEventBus()
			})
			await ispUpdater.run({ id: ispId, params: { name: '  NetUno  ' } })
			expect(ispRepo.findByName).toHaveBeenCalledWith('NetUno')
			expect(ispRepo.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'NetUno' }))
		})
	})

	describe('#6 SequelizeLocationMonitoringRepository.saveAll invalidates list keys once per batch', () => {
		it('invalidates global list keys once and individual keys per item', async () => {
			jest.spyOn(LocationMonitoringModel, 'bulkCreate').mockResolvedValue([] as never)
			const removeCachedData = jest.fn().mockResolvedValue(undefined)
			const repo = new SequelizeLocationMonitoringRepository({
				cache: { removeCachedData } as unknown as CacheService
			})

			const p1 = {
				id: 'm1',
				locationId: 'l1',
				status: 'ONLINE',
				lastScan: new Date(),
				lastSuccess: null,
				lastFailed: null
			}
			const p2 = {
				id: 'm2',
				locationId: 'l2',
				status: 'OFFLINE',
				lastScan: new Date(),
				lastSuccess: null,
				lastFailed: null
			}
			const p3 = {
				id: 'm3',
				locationId: 'l3',
				status: 'ONLINE',
				lastScan: new Date(),
				lastSuccess: null,
				lastFailed: null
			}

			await repo.saveAll([p1, p2, p3] as never)

			const removedKeys = removeCachedData.mock.calls.map(([arg]) => arg.cacheKey as string)
			const listInvalidations = removedKeys.filter(key => key === 'locationMonitoring:lists:*')
			expect(listInvalidations).toHaveLength(1)
			expect(removedKeys).toContain('locationMonitoring:id:m1')
			expect(removedKeys).toContain('locationMonitoring:id:m2')
			expect(removedKeys).toContain('locationMonitoring:id:m3')
			expect(removedKeys).toContain('locationMonitoring:locationId:l1')
			expect(removedKeys).toContain('locationMonitoring:locationId:l2')
			expect(removedKeys).toContain('locationMonitoring:locationId:l3')
		})
	})
})
