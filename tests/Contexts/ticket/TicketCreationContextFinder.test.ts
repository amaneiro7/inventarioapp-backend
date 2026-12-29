import { TicketCreationContextFinder } from '../../../src/Contexts/Ticket/Ticket/application/TicketCreationContextFinder'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { ForbiddenError } from '../../../src/Contexts/Shared/domain/errors/ForbiddenError'
import { UserTypeEnum } from '../../../src/Contexts/User/user/domain/valueObject/UserType'
import type {
	TicketActorContext,
	TicketLookupDeviceDto,
	TicketLookupEmployeeDto
} from '../../../src/Contexts/Ticket/Ticket/domain/entity/Ticket.dto'
import type { TicketRepository } from '../../../src/Contexts/Ticket/Ticket/domain/repository/TicketRepository'

const EMP_PORTAL: TicketLookupEmployeeDto = {
	id: 'emp-portal',
	name: 'Ana',
	lastName: 'Pérez',
	userName: 'aperez',
	email: 'aperez@example.com',
	employeeCode: 1001,
	unidadId: 'unit-portal',
	unidadName: 'Agencia Centro',
	locationId: 'loc-1',
	locationName: 'Agencia (001) Centro'
}

const DEV_OWN: TicketLookupDeviceDto = {
	id: 'dev-1',
	serial: 'SN-OWN-1',
	activo: 'ACT-001',
	categoryId: '1',
	categoryName: 'Computadora',
	brandName: 'Dell',
	modelName: 'OptiPlex 7090',
	computerName: 'PC-CENTRO-01',
	locationId: 'loc-1',
	locationName: 'Agencia (001) Centro',
	employeeId: 'emp-portal'
}

const DEV_LOC: TicketLookupDeviceDto = {
	id: 'dev-2',
	serial: 'SN-LOC-2',
	activo: 'ACT-002',
	categoryId: '3',
	categoryName: 'Impresora',
	brandName: 'HP',
	modelName: 'LaserJet',
	computerName: null,
	locationId: 'loc-1',
	locationName: 'Agencia (001) Centro',
	employeeId: null
}

const DEV_EXACT: TicketLookupDeviceDto = {
	id: 'dev-3',
	serial: 'SN-TEMP-9',
	activo: 'ACT-999',
	categoryId: '2',
	categoryName: 'Laptop',
	brandName: 'Lenovo',
	modelName: 'ThinkPad',
	computerName: 'LAP-TEMP-9',
	locationId: 'loc-2',
	locationName: 'Sede Principal',
	employeeId: null
}

function makeActor(overrides: Partial<TicketActorContext> = {}): TicketActorContext {
	return {
		userId: 'user-portal',
		employeeId: 'emp-portal',
		roleId: '8',
		userType: UserTypeEnum.PORTAL,
		unidadId: 'unit-portal',
		accessibleUnidadIds: ['unit-portal'],
		isAdmin: false,
		canReadList: false,
		canRead: false,
		canCreateOnBehalf: false,
		canCreateForOwnUnit: false,
		canClaim: false,
		canAssign: false,
		canUpdate: false,
		canRedirect: false,
		canResolve: false,
		canClose: false,
		canCancel: false,
		canApprove: false,
		canCommentInternal: false,
		canManageCrossUnit: false,
		...overrides
	}
}

describe('TicketCreationContextFinder', () => {
	let repo: jest.Mocked<TicketRepository>
	let finder: TicketCreationContextFinder

	beforeEach(() => {
		repo = {
			findEmployeeLookupById: jest.fn().mockResolvedValue(EMP_PORTAL),
			lookupDevices: jest.fn().mockResolvedValue([]),
			lookupEmployees: jest.fn().mockResolvedValue([EMP_PORTAL]),
			lookupLocations: jest.fn().mockResolvedValue([])
		} as unknown as jest.Mocked<TicketRepository>
		finder = new TicketCreationContextFinder({ ticketRepository: repo })
	})

	it('returns authenticated employee, assigned devices and location devices in getMyAssets', async () => {
		repo.lookupDevices.mockResolvedValueOnce([DEV_OWN]).mockResolvedValueOnce([DEV_LOC])

		const res = await finder.getMyAssets(makeActor())
		expect(res.employee).toEqual(EMP_PORTAL)
		expect(res.myDevices).toEqual([DEV_OWN])
		expect(res.locationDevices).toEqual([DEV_LOC])
		expect(repo.lookupDevices).toHaveBeenCalledWith({
			locationId: 'loc-1',
			excludeEmployeeId: 'emp-portal',
			limit: 30
		})
	})

	it('blocks Portal users from enumerating another employee devices or searching employees', async () => {
		await expect(finder.lookupDevices(makeActor(), { employeeId: 'emp-other' })).rejects.toThrow(ForbiddenError)
		await expect(finder.lookupEmployees(makeActor(), { search: 'ana' })).rejects.toThrow(ForbiddenError)
	})

	it('requires at least 3 chars for Portal search and deduplicates own/location/exact matches', async () => {
		await expect(finder.lookupDevices(makeActor(), { search: 'SN' })).rejects.toThrow(InvalidArgumentError)

		repo.lookupDevices
			.mockResolvedValueOnce([DEV_OWN])
			.mockResolvedValueOnce([DEV_OWN, DEV_LOC])
			.mockResolvedValueOnce([DEV_EXACT, DEV_OWN])

		const res = await finder.lookupDevices(makeActor(), { search: 'ACT-999' })
		expect(res.map(d => d.id)).toEqual(['dev-1', 'dev-2', 'dev-3'])
		expect(repo.lookupDevices).toHaveBeenCalledWith({
			search: 'ACT-999',
			exactMatchOnly: true,
			limit: 10
		})
	})

	it('allows Helpdesk/Security (canCreateOnBehalf) wide lookup on devices and employees', async () => {
		const helpdesk = makeActor({
			userType: UserTypeEnum.STAFF,
			canCreateOnBehalf: true
		})
		repo.lookupDevices.mockResolvedValue([DEV_EXACT])

		const devices = await finder.lookupDevices(helpdesk, { employeeId: 'emp-other', search: 'LAP' })
		expect(devices).toEqual([DEV_EXACT])
		expect(repo.lookupDevices).toHaveBeenCalledWith({
			employeeId: 'emp-other',
			locationId: undefined,
			search: 'LAP',
			exactMatchOnly: false,
			limit: 25
		})

		const employees = await finder.lookupEmployees(helpdesk, { search: 'aperez' })
		expect(employees).toEqual([EMP_PORTAL])
	})
})
