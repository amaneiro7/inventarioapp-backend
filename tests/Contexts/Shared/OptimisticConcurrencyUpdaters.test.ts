import { randomUUID } from 'node:crypto'
import { EmployeeUpdater } from '../../../src/Contexts/employee/Employee/application/EmployeeUpdater'
import { LocationUpdater } from '../../../src/Contexts/Location/Location/application/LocationUpdater'
import { AccessPolicyUpdater } from '../../../src/Contexts/AccessControl/AccessPolicy/application/AccessPolicyUpdater'
import { OptimisticConcurrencyError } from '../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { EmployeeTypesEnum } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { Nationalities } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeNationality'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'

describe('Optimistic Concurrency (version -> 409) in Employee, Location & AccessPolicy', () => {
	const eventBus = { publish: jest.fn().mockResolvedValue(undefined) } as unknown as jest.Mocked<EventBus>

	beforeEach(() => {
		jest.clearAllMocks()
	})

	it('EmployeeUpdater should throw OptimisticConcurrencyError on version mismatch and succeed when version matches', async () => {
		const id = randomUUID()
		const stored = {
			id,
			userName: 'aperez',
			type: EmployeeTypesEnum.REGULAR,
			name: 'Ana',
			lastName: 'Perez',
			email: 'ana.perez@bnc.com',
			isStillWorking: true,
			employeeCode: 1025,
			nationality: Nationalities.V,
			cedula: 18500123,
			locationId: randomUUID(),
			unidadId: randomUUID(),
			cargoId: randomUUID(),
			extension: [],
			phone: [],
			version: 3
		}
		const employeeRepository = {
			findById: jest.fn().mockResolvedValue(stored),
			save: jest.fn().mockResolvedValue(undefined)
		}
		const updater = new EmployeeUpdater({
			employeeRepository: employeeRepository as never,
			locationRepository: { findById: jest.fn() } as never,
			unidadRepository: { findById: jest.fn() } as never,
			cargoRepository: { findById: jest.fn() } as never,
			settingsFinder: { findAsJson: jest.fn().mockResolvedValue(['bnc.com']) } as never,
			eventBus
		})

		await expect(updater.run({ id, params: { name: 'Ana Maria', version: 2 } })).rejects.toThrow(
			OptimisticConcurrencyError
		)
		expect(employeeRepository.save).not.toHaveBeenCalled()

		await updater.run({ id, params: { name: 'Ana Maria', version: 3 } })
		expect(employeeRepository.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Ana Maria', version: 3 }))
	})

	it('LocationUpdater should throw OptimisticConcurrencyError on version mismatch and succeed when version matches', async () => {
		const id = randomUUID()
		const siteId = randomUUID()
		const stored = {
			id,
			name: 'Piso 2',
			typeOfSiteId: '1',
			siteId,
			subnet: null,
			locationStatusId: '1',
			agencyClassification: null,
			ispLinks: [],
			version: 5
		}
		const locationRepository = {
			findById: jest.fn().mockResolvedValue(stored),
			findByName: jest.fn().mockResolvedValue(null),
			save: jest.fn().mockResolvedValue(undefined)
		}
		const updater = new LocationUpdater({
			locationRepository: locationRepository as never,
			typeOfSiteRepository: { findById: jest.fn() } as never,
			siteRepository: { findById: jest.fn() } as never,
			locationStatusRepository: { findById: jest.fn() } as never,
			ispLinkRepository: { findById: jest.fn() } as never,
			eventBus
		})

		await expect(updater.run({ id, params: { name: 'Piso 3', version: 4 } })).rejects.toThrow(
			OptimisticConcurrencyError
		)
		expect(locationRepository.save).not.toHaveBeenCalled()

		await updater.run({ id, params: { name: 'Piso 3', version: 5 } })
		expect(locationRepository.save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Piso 3', version: 5 }))
	})

	it('AccessPolicyUpdater should throw OptimisticConcurrencyError on version mismatch and succeed when version matches', async () => {
		const id = randomUUID()
		const groupId = randomUUID()
		const stored = {
			id,
			name: 'Soporte',
			roleId: 2,
			cargoId: null,
			unidadId: null,
			priority: 10,
			allowedCategoryIds: null,
			permissionsGroups: [{ id: groupId, name: 'Grupo 1' }],
			version: 2
		}
		const accessPolicyRepository = {
			findById: jest.fn().mockResolvedValue(stored),
			findByName: jest.fn().mockResolvedValue(null),
			save: jest.fn().mockResolvedValue(undefined)
		}
		const updater = new AccessPolicyUpdater({
			accessPolicyRepository: accessPolicyRepository as never,
			permissionGroupRepository: { findByIds: jest.fn().mockResolvedValue([{ id: groupId }]) } as never,
			roleRepository: { findById: jest.fn() } as never,
			unidadRepository: { findById: jest.fn() } as never,
			cargoRepository: { findById: jest.fn() } as never,
			eventBus
		})

		await expect(
			updater.run({
				id,
				params: {
					name: 'Soporte N2',
					roleId: 2,
					cargoId: null,
					unidadId: null,
					priority: 10,
					permissionGroupIds: [groupId],
					version: 1
				}
			})
		).rejects.toThrow(OptimisticConcurrencyError)
		expect(accessPolicyRepository.save).not.toHaveBeenCalled()

		await updater.run({
			id,
			params: {
				name: 'Soporte N2',
				roleId: 2,
				cargoId: null,
				unidadId: null,
				priority: 10,
				permissionGroupIds: [groupId],
				version: 2
			}
		})
		expect(accessPolicyRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({ name: 'Soporte N2', version: 2 })
		)
	})
})
