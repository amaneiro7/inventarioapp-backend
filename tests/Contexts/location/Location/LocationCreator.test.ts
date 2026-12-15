import { randomUUID } from 'node:crypto'
import { LocationCreator } from '../../../../src/Contexts/Location/Location/application/LocationCreator'
import { TypeOfSiteList } from '../../../../src/Contexts/Location/TypeOfSite/domain/TypeOfSiteList'
import { AgencyClassificationEnum } from '../../../../src/Contexts/Location/Location/domain/valueObject/AgencyClassification'
import { LocationNameAlreadyExistError } from '../../../../src/Contexts/Location/Location/domain/errors/LocationNameAlreadyExistError'
import { SiteDoesNotExistError } from '../../../../src/Contexts/Location/Site/domain/errors/SiteDoesNotExistError'
import { type LocationRepository } from '../../../../src/Contexts/Location/Location/domain/repository/LocationRepository'
import { type TypeOfSiteRepository } from '../../../../src/Contexts/Location/TypeOfSite/domain/repository/TypeOfSiteRepository'
import { type SiteRepository } from '../../../../src/Contexts/Location/Site/domain/repository/SiteRepository'
import { type LocationStatusRepository } from '../../../../src/Contexts/Location/LocationStatus/domain/repository/LocationStatusRepository'
import { type ISPLinkRepository } from '../../../../src/Contexts/Location/ISPLinks/domain/repository/ISPLinkRepository'
import { type EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'
import { type LocationParams } from '../../../../src/Contexts/Location/Location/domain/entity/Location.dto'

describe('LocationCreator', () => {
	let creator: LocationCreator
	let locationRepository: jest.Mocked<LocationRepository>
	let typeOfSiteRepository: jest.Mocked<TypeOfSiteRepository>
	let siteRepository: jest.Mocked<SiteRepository>
	let locationStatusRepository: jest.Mocked<LocationStatusRepository>
	let ispLinkRepository: jest.Mocked<ISPLinkRepository>
	let eventBus: jest.Mocked<EventBus>

	const ispId = randomUUID()
	const validParams: LocationParams = {
		name: 'Agencia Altamira',
		typeOfSiteId: TypeOfSiteList.AGENCIA,
		siteId: randomUUID(),
		subnet: '10.30.10.0',
		locationStatusId: '1',
		agencyClassification: AgencyClassificationEnum.B,
		isplinks: [ispId]
	}

	beforeEach(() => {
		locationRepository = {
			save: jest.fn(),
			findByName: jest.fn().mockResolvedValue(null)
		} as unknown as jest.Mocked<LocationRepository>
		typeOfSiteRepository = {
			findById: jest.fn().mockResolvedValue({ id: validParams.typeOfSiteId })
		} as unknown as jest.Mocked<TypeOfSiteRepository>
		siteRepository = {
			findById: jest.fn().mockResolvedValue({ id: validParams.siteId })
		} as unknown as jest.Mocked<SiteRepository>
		locationStatusRepository = {
			findById: jest.fn().mockResolvedValue({ id: validParams.locationStatusId })
		} as unknown as jest.Mocked<LocationStatusRepository>
		ispLinkRepository = {
			findByIds: jest.fn().mockResolvedValue([{ id: ispId }])
		} as unknown as jest.Mocked<ISPLinkRepository>
		eventBus = { publish: jest.fn(), addSubscribers: jest.fn() } as unknown as jest.Mocked<EventBus>

		creator = new LocationCreator({
			locationRepository,
			typeOfSiteRepository,
			siteRepository,
			locationStatusRepository,
			ispLinkRepository,
			eventBus
		})
	})

	it('should create and persist a location when all checks pass', async () => {
		await creator.run(validParams)

		expect(locationRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({
				name: validParams.name,
				siteId: validParams.siteId,
				subnet: validParams.subnet,
				isplinks: [ispId]
			})
		)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it('should reject duplicate location names', async () => {
		locationRepository.findByName.mockResolvedValue({ id: randomUUID(), name: validParams.name } as never)

		await expect(creator.run(validParams)).rejects.toThrow(LocationNameAlreadyExistError)
		expect(locationRepository.save).not.toHaveBeenCalled()
	})

	it('should reject when referenced site does not exist', async () => {
		siteRepository.findById.mockResolvedValue(null)

		await expect(creator.run(validParams)).rejects.toThrow(SiteDoesNotExistError)
		expect(locationRepository.save).not.toHaveBeenCalled()
	})
})
