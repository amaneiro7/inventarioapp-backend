import { Location } from '../domain/entity/Location'
import { LocationStatusExistenceChecker } from '../../LocationStatus/domain/service/LocationStatusExistanceChecker'
import { SiteExistenceChecker } from '../../Site/domain/service/SiteExistanceChecker'
import { TypeOfSiteExistenceChecker } from '../../TypeOfSite/domain/service/TypeOfSiteExistanceChecker'
import { LocationNameUniquenessChecker } from '../domain/service/LocationNameUniquenessChecker'
import { type LocationStatusRepository } from '../../LocationStatus/domain/repository/LocationStatusRepository'
import { type LocationRepository } from '../domain/repository/LocationRepository'
import { type TypeOfSiteRepository } from '../../TypeOfSite/domain/repository/TypeOfSiteRepository'
import { type SiteRepository } from '../../Site/domain/repository/SiteRepository'
import { type LocationParams } from '../domain/entity/Location.dto'
import { type EventBus } from '../../../Shared/domain/event/EventBus'
import { ISPLinkExistenceChecker } from '../../ISPLinks/domain/service/ISPLinkExistanceChecker'
import { ISPLinkRepository } from '../../ISPLinks/domain/repository/ISPLinkRepository'

/**
 * Service to create a new Location.
 */
export class LocationCreator {
	private readonly locationRepository: LocationRepository
	private readonly locationNameUniquenessChecker: LocationNameUniquenessChecker
	private readonly locationStatusExistenceChecker: LocationStatusExistenceChecker
	private readonly siteExistenceChecker: SiteExistenceChecker
	private readonly typeOfSiteExistenceChecker: TypeOfSiteExistenceChecker
	private readonly ispLinkExistenceChecker: ISPLinkExistenceChecker
	private readonly eventBus: EventBus
	constructor({
		locationRepository,
		typeOfSiteRepository,
		siteRepository,
		locationStatusRepository,
		ispLinkRepository,
		eventBus
	}: {
		locationRepository: LocationRepository
		typeOfSiteRepository: TypeOfSiteRepository
		siteRepository: SiteRepository
		locationStatusRepository: LocationStatusRepository
		ispLinkRepository: ISPLinkRepository
		eventBus: EventBus
	}) {
		this.locationRepository = locationRepository
		this.locationNameUniquenessChecker = new LocationNameUniquenessChecker(locationRepository)
		this.locationStatusExistenceChecker = new LocationStatusExistenceChecker(locationStatusRepository)
		this.siteExistenceChecker = new SiteExistenceChecker(siteRepository)
		this.typeOfSiteExistenceChecker = new TypeOfSiteExistenceChecker(typeOfSiteRepository)
		this.ispLinkExistenceChecker = new ISPLinkExistenceChecker(ispLinkRepository)
		this.eventBus = eventBus
	}

	/**
	 * Runs the service to create a new location.
	 * It performs several validations before creating the location and its monitoring entry.
	 * @param {LocationParams} params - The parameters for creating the location.
	 * @returns {Promise<void>} A promise that resolves when the location and its monitoring are successfully created.
	 */
	async run(params: LocationParams): Promise<void> {
		const trimmedName = params.name.trim()
		const uniqueIspLinks = Array.from(new Set(params.isplinks ?? []))

		await Promise.all([
			this.locationNameUniquenessChecker.ensureUnique(trimmedName),
			this.locationStatusExistenceChecker.ensureExist(params.locationStatusId),
			this.siteExistenceChecker.ensureExist(params.siteId),
			this.typeOfSiteExistenceChecker.ensureExist(params.typeOfSiteId),
			this.ispLinkExistenceChecker.ensureExist(uniqueIspLinks)
		])
		const location = Location.create({ ...params, name: trimmedName, isplinks: uniqueIspLinks })

		// 1. Persistencia: El 'await' garantiza que el dato esté en la DB antes de continuar.
		await this.locationRepository.save(location.toPrimitives())

		// 2. Publicación: El evento se dispara solo si el guardado fue exitoso.
		// Los suscriptores pueden buscar la entidad en la DB con seguridad.
		await this.eventBus.publish(location.pullDomainEvents())
	}
}
