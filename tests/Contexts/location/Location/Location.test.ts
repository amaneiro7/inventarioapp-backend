import { randomUUID } from 'node:crypto'
import { Location } from '../../../../src/Contexts/Location/Location/domain/entity/Location'
import { TypeOfSiteList } from '../../../../src/Contexts/Location/TypeOfSite/domain/TypeOfSiteList'
import { AgencyClassificationEnum } from '../../../../src/Contexts/Location/Location/domain/valueObject/AgencyClassification'
import { LocationCreatedDomainEvent } from '../../../../src/Contexts/Location/Location/domain/event/LocationCreatedDomainEvent'
import { LocationRenamedDomainEvent } from '../../../../src/Contexts/Location/Location/domain/event/LocationRenamedDomainEvent'
import { LocationSubnetChangedDomainEvent } from '../../../../src/Contexts/Location/Location/domain/event/LocationSubnetChangedDomainEvent'
import { InvalidArgumentError } from '../../../../src/Contexts/Shared/domain/errors/ApiError'
import { InvalidLocationSubnetError } from '../../../../src/Contexts/Location/Location/domain/errors/InvalidLocationSubnetError'
import { type LocationParams } from '../../../../src/Contexts/Location/Location/domain/entity/Location.dto'

const buildLocationParams = (overrides: Partial<LocationParams> = {}): LocationParams => ({
	name: 'Agencia Sabana Grande',
	typeOfSiteId: TypeOfSiteList.AGENCIA,
	siteId: randomUUID(),
	subnet: '10.20.30.0',
	locationStatusId: '1',
	agencyClassification: AgencyClassificationEnum.A,
	isplinks: [randomUUID()],
	...overrides
})

describe('Location Domain Entity', () => {
	it('should create an AGENCIA location with subnet and ISP links and record LocationCreatedDomainEvent', () => {
		const params = buildLocationParams()
		const location = Location.create(params)

		expect(location.idValue).toBeDefined()
		expect(location.nameValue).toBe(params.name)
		expect(location.ispLinkValue).toEqual(params.isplinks)

		const events = location.pullDomainEvents()
		expect(events).toHaveLength(1)
		expect(events[0]).toBeInstanceOf(LocationCreatedDomainEvent)
	})

	it('should ignore isplinks when creating a non-AGENCIA location', () => {
		const location = Location.create(
			buildLocationParams({
				typeOfSiteId: TypeOfSiteList.TORRE,
				agencyClassification: null,
				isplinks: [randomUUID()]
			})
		)

		expect(location.ispLinkValue).toEqual([])
	})

	it('should throw InvalidArgumentError if ALMACEN has a subnet', () => {
		expect(() =>
			Location.create(
				buildLocationParams({
					typeOfSiteId: TypeOfSiteList.ALMACEN,
					subnet: '192.168.1.0',
					agencyClassification: null,
					isplinks: []
				})
			)
		).toThrow('Una ubicación con tipo de sitio "Almacén" no puede tener una subred.')
	})

	it('should throw InvalidArgumentError if AGENCIA has no agencyClassification', () => {
		expect(() =>
			Location.create(
				buildLocationParams({
					typeOfSiteId: TypeOfSiteList.AGENCIA,
					agencyClassification: null
				})
			)
		).toThrow('Una ubicación con tipo de sitio "Agencia" debe tener una clasificación de agencia.')
	})

	it('should throw InvalidLocationSubnetError for malformed subnet IP', () => {
		expect(() => Location.create(buildLocationParams({ subnet: '999.999.1.1' }))).toThrow(
			InvalidLocationSubnetError
		)
	})

	it('should reject invalid agencyClassification values', () => {
		expect(() =>
			Location.create(buildLocationParams({ agencyClassification: 'Z' as AgencyClassificationEnum }))
		).toThrow(InvalidArgumentError)
	})

	it('should record rename and subnet changed domain events on updates', () => {
		const location = Location.create(buildLocationParams())
		location.pullDomainEvents()

		location.updateLocationName('Agencia Chacao')
		location.updateSubnet('10.20.40.0')

		const events = location.pullDomainEvents()
		expect(events.some(e => e instanceof LocationRenamedDomainEvent)).toBe(true)
		expect(events.some(e => e instanceof LocationSubnetChangedDomainEvent)).toBe(true)
	})
})
