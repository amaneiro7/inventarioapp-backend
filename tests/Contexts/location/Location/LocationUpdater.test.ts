import { randomUUID } from 'node:crypto'
import { LocationUpdater } from '../../../../src/Contexts/Location/Location/application/LocationUpdater'
import { LocationDoesNotExistError } from '../../../../src/Contexts/Location/Location/domain/errors/LocationDoesNotExistError'
import { LocationNameAlreadyExistError } from '../../../../src/Contexts/Location/Location/domain/errors/LocationNameAlreadyExistError'
import { OptimisticConcurrencyError } from '../../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { TypeOfSiteList } from '../../../../src/Contexts/Location/TypeOfSite/domain/TypeOfSiteList'
import { AgencyClassificationEnum } from '../../../../src/Contexts/Location/Location/domain/valueObject/AgencyClassification'
import { type LocationDto } from '../../../../src/Contexts/Location/Location/domain/entity/Location.dto'
import { type LocationRepository } from '../../../../src/Contexts/Location/Location/domain/repository/LocationRepository'
import { type TypeOfSiteRepository } from '../../../../src/Contexts/Location/TypeOfSite/domain/repository/TypeOfSiteRepository'
import { type SiteRepository } from '../../../../src/Contexts/Location/Site/domain/repository/SiteRepository'
import { type LocationStatusRepository } from '../../../../src/Contexts/Location/LocationStatus/domain/repository/LocationStatusRepository'
import { type ISPLinkRepository } from '../../../../src/Contexts/Location/ISPLinks/domain/repository/ISPLinkRepository'
import { type EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'

describe('LocationUpdater', () => {
	let updater: LocationUpdater
	let locationRepository: jest.Mocked<LocationRepository>
	let typeOfSiteRepository: jest.Mocked<TypeOfSiteRepository>
	let siteRepository: jest.Mocked<SiteRepository>
	let locationStatusRepository: jest.Mocked<LocationStatusRepository>
	let ispLinkRepository: jest.Mocked<ISPLinkRepository>
	let eventBus: jest.Mocked<EventBus>

	const locationId = randomUUID()
	const siteId = randomUUID()

	const buildStoredLocation = (overrides: Partial<LocationDto> = {}): LocationDto =>
		({
			id: locationId,
			name: 'Agencia Centro',
			typeOfSiteId: TypeOfSiteList.AGENCIA,
			siteId,
			subnet: '10.30.20.0',
			locationStatusId: '1',
			agencyClassification: AgencyClassificationEnum.B,
			ispLinks: [],
			version: 1,
			...overrides
		}) as unknown as LocationDto

	beforeEach(() => {
		locationRepository = {
			findById: jest.fn().mockResolvedValue(buildStoredLocation()),
			findByName: jest.fn().mockResolvedValue(null),
			save: jest.fn().mockResolvedValue(undefined)
		} as unknown as jest.Mocked<LocationRepository>
		typeOfSiteRepository = {
			findById: jest.fn().mockResolvedValue({ id: TypeOfSiteList.AGENCIA })
		} as unknown as jest.Mocked<TypeOfSiteRepository>
		siteRepository = {
			findById: jest.fn().mockResolvedValue({ id: siteId })
		} as unknown as jest.Mocked<SiteRepository>
		locationStatusRepository = {
			findById: jest.fn().mockResolvedValue({ id: '1' })
		} as unknown as jest.Mocked<LocationStatusRepository>
		ispLinkRepository = {
			findByIds: jest.fn().mockResolvedValue([])
		} as unknown as jest.Mocked<ISPLinkRepository>
		eventBus = {
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>

		updater = new LocationUpdater({
			locationRepository,
			typeOfSiteRepository,
			siteRepository,
			locationStatusRepository,
			ispLinkRepository,
			eventBus
		})
	})

	it('throws LocationDoesNotExistError when location is missing', async () => {
		locationRepository.findById.mockResolvedValueOnce(null)

		await expect(updater.run({ id: locationId, params: { name: 'Nueva' } })).rejects.toThrow(
			LocationDoesNotExistError
		)
		expect(locationRepository.save).not.toHaveBeenCalled()
	})

	it('throws OptimisticConcurrencyError when version does not match', async () => {
		await expect(updater.run({ id: locationId, params: { name: 'Nueva', version: 0 } })).rejects.toThrow(
			OptimisticConcurrencyError
		)
		expect(locationRepository.save).not.toHaveBeenCalled()
	})

	it('throws LocationNameAlreadyExistError when renaming to an existing location name', async () => {
		locationRepository.findByName.mockResolvedValueOnce({ id: randomUUID(), name: 'Agencia Norte' } as never)

		await expect(updater.run({ id: locationId, params: { name: 'Agencia Norte', version: 1 } })).rejects.toThrow(
			LocationNameAlreadyExistError
		)
		expect(locationRepository.save).not.toHaveBeenCalled()
	})

	it('updates location and publishes domain events when valid', async () => {
		await updater.run({ id: locationId, params: { name: 'Agencia Chacao', version: 1 } })

		expect(locationRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ id: locationId, name: 'Agencia Chacao' })
		)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})
})
