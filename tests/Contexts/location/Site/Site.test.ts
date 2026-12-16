import { randomUUID } from 'node:crypto'
import { Site } from '../../../../src/Contexts/Location/Site/domain/entity/Site'
import { SiteCreator } from '../../../../src/Contexts/Location/Site/application/SiteCreator'
import { SiteCreatedDomainEvent } from '../../../../src/Contexts/Location/Site/domain/event/SiteCreatedDomainEvent'
import { SiteAlreadyExistError } from '../../../../src/Contexts/Location/Site/domain/errors/SiteAlreadyExistError'
import { CityDoesNotExistError } from '../../../../src/Contexts/Location/City/domain/errors/CityDoesNotExistError'
import { type SiteRepository } from '../../../../src/Contexts/Location/Site/domain/repository/SiteRepository'
import { type CityRepository } from '../../../../src/Contexts/Location/City/domain/repository/CityRepository'
import { type EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'

describe('Site Domain & SiteCreator', () => {
	it('should create Site entity and emit SiteCreatedDomainEvent', () => {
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
			cityId
		})
		const events = site.pullDomainEvents()
		expect(events).toHaveLength(1)
		expect(events[0]).toBeInstanceOf(SiteCreatedDomainEvent)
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

			expect(siteRepository.save).toHaveBeenCalledWith(expect.objectContaining(validParams))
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
})
