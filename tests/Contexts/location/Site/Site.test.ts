import { randomUUID } from 'node:crypto'
import { Site } from '../../../../src/Contexts/Location/Site/domain/entity/Site'
import { SiteCreator } from '../../../../src/Contexts/Location/Site/application/SiteCreator'
import { SiteUpdater } from '../../../../src/Contexts/Location/Site/application/SiteUpdater'
import { SiteLatitude } from '../../../../src/Contexts/Location/Site/domain/valueObject/SiteLatitude'
import { SiteLongitude } from '../../../../src/Contexts/Location/Site/domain/valueObject/SiteLongitude'
import { SiteCreatedDomainEvent } from '../../../../src/Contexts/Location/Site/domain/event/SiteCreatedDomainEvent'
import { SiteAlreadyExistError } from '../../../../src/Contexts/Location/Site/domain/errors/SiteAlreadyExistError'
import { CityDoesNotExistError } from '../../../../src/Contexts/Location/City/domain/errors/CityDoesNotExistError'
import { InvalidArgumentError } from '../../../../src/Contexts/Shared/domain/errors/ApiError'
import { type SiteRepository } from '../../../../src/Contexts/Location/Site/domain/repository/SiteRepository'
import { type CityRepository } from '../../../../src/Contexts/Location/City/domain/repository/CityRepository'
import { type EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'

describe('Site Domain, Coordinates & Use Cases', () => {
	it('should create Site entity with null coordinates by default and emit SiteCreatedDomainEvent', () => {
		const cityId = randomUUID()
		const site = Site.create({
			name: 'Torre BNC',
			address: 'Av. Principal El Rosal',
			cityId
		})

		expect(site.toPrimitives()).toEqual({
			id: site.idValue,
			name: 'Torre BNC',
			address: 'Av. Principal El Rosal',
			cityId,
			latitude: null,
			longitude: null
		})
		const events = site.pullDomainEvents()
		expect(events).toHaveLength(1)
		expect(events[0]).toBeInstanceOf(SiteCreatedDomainEvent)
	})

	it('should validate latitude and longitude ranges and require both values together', () => {
		expect(new SiteLatitude(null).value).toBeNull()
		expect(new SiteLatitude(-90).value).toBe(-90)
		expect(new SiteLatitude(90).value).toBe(90)
		expect(() => new SiteLatitude(90.1)).toThrow(InvalidArgumentError)
		expect(() => new SiteLatitude(-91)).toThrow(InvalidArgumentError)
		expect(() => new SiteLatitude(Number.NaN)).toThrow(InvalidArgumentError)
		expect(() => new SiteLatitude(Number.POSITIVE_INFINITY)).toThrow(InvalidArgumentError)

		expect(new SiteLongitude(null).value).toBeNull()
		expect(new SiteLongitude(-180).value).toBe(-180)
		expect(new SiteLongitude(180).value).toBe(180)
		expect(() => new SiteLongitude(180.1)).toThrow(InvalidArgumentError)
		expect(() => new SiteLongitude(-181)).toThrow(InvalidArgumentError)
		expect(() => new SiteLongitude(Number.NaN)).toThrow(InvalidArgumentError)

		const cityId = randomUUID()
		expect(() =>
			Site.create({
				name: 'Sede Incompleta',
				address: 'Av. Principal',
				cityId,
				latitude: 10.491016,
				longitude: null
			})
		).toThrow(InvalidArgumentError)

		const withCoords = Site.create({
			name: 'Sede Completa',
			address: 'Av. Principal El Rosal',
			cityId,
			latitude: 10.491016,
			longitude: -66.863274
		})
		expect(withCoords.latitudeValue).toBe(10.491016)
		expect(withCoords.longitudeValue).toBe(-66.863274)
	})

	describe('SiteCreator', () => {
		let siteRepository: jest.Mocked<SiteRepository>
		let cityRepository: jest.Mocked<CityRepository>
		let eventBus: jest.Mocked<EventBus>
		let creator: SiteCreator

		const validParams = {
			name: 'Sede Principal',
			address: 'Av. Universidad',
			cityId: randomUUID()
		}

		beforeEach(() => {
			siteRepository = {
				save: jest.fn(),
				findByName: jest.fn().mockResolvedValue(null)
			} as unknown as jest.Mocked<SiteRepository>
			cityRepository = {
				findById: jest.fn().mockResolvedValue({ id: validParams.cityId })
			} as unknown as jest.Mocked<CityRepository>
			eventBus = { publish: jest.fn(), addSubscribers: jest.fn() } as unknown as jest.Mocked<EventBus>
			creator = new SiteCreator({ siteRepository, cityRepository, eventBus })
		})

		it('should save site and publish event when valid', async () => {
			await creator.run(validParams)

			expect(siteRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					...validParams,
					latitude: null,
					longitude: null
				})
			)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})

		it('should throw SiteAlreadyExistError if site name exists', async () => {
			siteRepository.findByName.mockResolvedValue({ id: randomUUID(), ...validParams } as never)

			await expect(creator.run(validParams)).rejects.toThrow(SiteAlreadyExistError)
			expect(siteRepository.save).not.toHaveBeenCalled()
		})

		it('should throw CityDoesNotExistError if city does not exist', async () => {
			cityRepository.findById.mockResolvedValue(null)

			await expect(creator.run(validParams)).rejects.toThrow(CityDoesNotExistError)
			expect(siteRepository.save).not.toHaveBeenCalled()
		})
	})

	describe('SiteUpdater coordinates', () => {
		const siteId = randomUUID()
		const cityId = randomUUID()

		const makeUpdater = (existing: Record<string, unknown>) => {
			const siteRepository = {
				findById: jest.fn().mockResolvedValue(existing),
				findByName: jest.fn().mockResolvedValue(null),
				save: jest.fn()
			} as unknown as jest.Mocked<SiteRepository>
			const eventBus = { publish: jest.fn(), addSubscribers: jest.fn() } as unknown as jest.Mocked<EventBus>
			return { siteRepository, eventBus, updater: new SiteUpdater({ siteRepository, eventBus }) }
		}

		it('should update both coordinates and clear them when both are null', async () => {
			const { siteRepository, eventBus, updater } = makeUpdater({
				id: siteId,
				name: 'Torre BNC',
				address: 'Av. Principal El Rosal',
				cityId,
				latitude: null,
				longitude: null
			})

			await updater.run({ id: siteId, params: { latitude: 10.491016, longitude: -66.863274 } })
			expect(siteRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ latitude: 10.491016, longitude: -66.863274 })
			)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)

			siteRepository.findById.mockResolvedValueOnce({
				id: siteId,
				name: 'Torre BNC',
				address: 'Av. Principal El Rosal',
				cityId,
				latitude: 10.491016,
				longitude: -66.863274
			} as never)
			await updater.run({ id: siteId, params: { latitude: null, longitude: null } })
			expect(siteRepository.save).toHaveBeenLastCalledWith(
				expect.objectContaining({ latitude: null, longitude: null })
			)
			expect(siteRepository.save).toHaveBeenCalledTimes(2)
		})

		it('should reject partial or mismatched coordinate updates with 400 InvalidArgumentError', async () => {
			const { siteRepository, updater } = makeUpdater({
				id: siteId,
				name: 'Torre BNC',
				address: 'Av. Principal El Rosal',
				cityId,
				latitude: null,
				longitude: null
			})

			await expect(updater.run({ id: siteId, params: { latitude: 10.491016 } })).rejects.toThrow(
				InvalidArgumentError
			)
			await expect(updater.run({ id: siteId, params: { latitude: 10.491016, longitude: null } })).rejects.toThrow(
				InvalidArgumentError
			)
			expect(siteRepository.save).not.toHaveBeenCalled()
		})
	})
})
