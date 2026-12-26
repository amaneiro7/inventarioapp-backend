import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../Shared/domain/errors/ForbiddenError'
import type {
	TicketActorContext,
	TicketLookupDeviceDto,
	TicketLookupEmployeeDto,
	TicketLookupLocationDto,
	TicketMyAssetsContextDto
} from '../domain/entity/Ticket.dto'
import type { TicketRepository } from '../domain/repository/TicketRepository'

const MIN_PORTAL_DEVICE_SEARCH_LENGTH = 3
const DEFAULT_DEVICE_LIMIT = 25

function dedupeDevices(devices: TicketLookupDeviceDto[], limit: number): TicketLookupDeviceDto[] {
	const seen = new Set<string>()
	const result: TicketLookupDeviceDto[] = []
	for (const dev of devices) {
		if (!seen.has(dev.id)) {
			seen.add(dev.id)
			result.push(dev)
			if (result.length >= limit) break
		}
	}
	return result
}

/**
 * @class TicketCreationContextFinder
 * @description Provides safe, minimal-projection lookup endpoints so Portal and Support users
 * can pre-fill their own devices or search affected devices/employees/locations while creating tickets
 * without requiring broad Inventory permissions.
 */
export class TicketCreationContextFinder {
	private readonly ticketRepository: TicketRepository

	constructor({ ticketRepository }: { ticketRepository: TicketRepository }) {
		this.ticketRepository = ticketRepository
	}

	async getMyAssets(actor: TicketActorContext): Promise<TicketMyAssetsContextDto> {
		const employee = await this.ticketRepository.findEmployeeLookupById(actor.employeeId)
		const [myDevices, locationDevices] = await Promise.all([
			this.ticketRepository.lookupDevices({ employeeId: actor.employeeId, limit: DEFAULT_DEVICE_LIMIT }),
			employee?.locationId
				? this.ticketRepository.lookupDevices({
						locationId: employee.locationId,
						excludeEmployeeId: actor.employeeId,
						limit: 30
					})
				: Promise.resolve([])
		])

		return {
			employee,
			myDevices,
			locationDevices
		}
	}

	async lookupDevices(
		actor: TicketActorContext,
		query: { search?: string; employeeId?: string; locationId?: string }
	): Promise<TicketLookupDeviceDto[]> {
		const hasWideScope = actor.isAdmin || actor.canCreateOnBehalf || actor.canReadList
		const trimmedSearch = query.search?.trim() || undefined

		if (hasWideScope) {
			return this.ticketRepository.lookupDevices({
				employeeId: query.employeeId,
				locationId: query.locationId,
				search: trimmedSearch,
				exactMatchOnly: false,
				limit: DEFAULT_DEVICE_LIMIT
			})
		}

		// Usuario Portal estándar: no puede enumerar equipos de otro empleado ni el inventario masivo
		if (query.employeeId && query.employeeId !== actor.employeeId) {
			throw new ForbiddenError('Solo puedes consultar tus propios equipos o los de tu ubicación.')
		}

		const employee = await this.ticketRepository.findEmployeeLookupById(actor.employeeId)

		if (trimmedSearch) {
			if (trimmedSearch.length < MIN_PORTAL_DEVICE_SEARCH_LENGTH) {
				throw new InvalidArgumentError(
					`La búsqueda de equipos debe tener al menos ${MIN_PORTAL_DEVICE_SEARCH_LENGTH} caracteres.`
				)
			}

			const [ownMatches, locationMatches, exactMatches] = await Promise.all([
				this.ticketRepository.lookupDevices({
					employeeId: actor.employeeId,
					search: trimmedSearch,
					exactMatchOnly: false,
					limit: DEFAULT_DEVICE_LIMIT
				}),
				employee?.locationId
					? this.ticketRepository.lookupDevices({
							locationId: employee.locationId,
							search: trimmedSearch,
							exactMatchOnly: false,
							limit: DEFAULT_DEVICE_LIMIT
						})
					: Promise.resolve([]),
				this.ticketRepository.lookupDevices({
					search: trimmedSearch,
					exactMatchOnly: true,
					limit: 10
				})
			])

			return dedupeDevices([...ownMatches, ...locationMatches, ...exactMatches], DEFAULT_DEVICE_LIMIT)
		}

		const [myDevices, locationDevices] = await Promise.all([
			this.ticketRepository.lookupDevices({ employeeId: actor.employeeId, limit: DEFAULT_DEVICE_LIMIT }),
			employee?.locationId
				? this.ticketRepository.lookupDevices({
						locationId: employee.locationId,
						excludeEmployeeId: actor.employeeId,
						limit: DEFAULT_DEVICE_LIMIT
					})
				: Promise.resolve([])
		])

		return dedupeDevices([...myDevices, ...locationDevices], DEFAULT_DEVICE_LIMIT)
	}

	async lookupEmployees(actor: TicketActorContext, query: { search?: string }): Promise<TicketLookupEmployeeDto[]> {
		if (!actor.isAdmin && !actor.canCreateOnBehalf && !actor.canReadList) {
			throw new ForbiddenError('No tienes permiso para buscar otros empleados.')
		}
		return this.ticketRepository.lookupEmployees({
			search: query.search?.trim() || undefined,
			limit: 20
		})
	}

	async lookupLocations(_actor: TicketActorContext, query: { search?: string }): Promise<TicketLookupLocationDto[]> {
		return this.ticketRepository.lookupLocations({
			search: query.search?.trim() || undefined,
			limit: 30
		})
	}
}
