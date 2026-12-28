import { randomUUID } from 'node:crypto'
import { AccessPolicyUpdater } from '../../../src/Contexts/AccessControl/AccessPolicy/application/AccessPolicyUpdater'
import { CargoUpdater } from '../../../src/Contexts/employee/Cargo/application/CargoUpdater'
import { UnidadUpdater } from '../../../src/Contexts/employee/Unidad/application/UnidadUpdater'
import { EmployeeRemover } from '../../../src/Contexts/employee/Employee/application/EmployeeRemover'
import { PermissionRemover } from '../../../src/Contexts/AccessControl/Permission/application/PermissionRemover'
import { PermissionGroupUpdater } from '../../../src/Contexts/AccessControl/PermissionGroup/application/PermissionGroupUpdater'
import { OptimisticConcurrencyError } from '../../../src/Contexts/Shared/domain/errors/OptimisticConcurrencyError'
import { ApiError } from '../../../src/Contexts/Shared/domain/errors/ApiError'
import { EmployeeTypesEnum } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeType'
import { Nationalities } from '../../../src/Contexts/employee/Employee/domain/valueObject/EmployeeNationality'
import type { EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'

describe('Bloque 1B Hardening (#4, #5, #6 y concurrencia optimista)', () => {
	const createEventBus = (): jest.Mocked<EventBus> =>
		({
			publish: jest.fn().mockResolvedValue(undefined),
			addSubscribers: jest.fn()
		}) as unknown as jest.Mocked<EventBus>

	describe('#4 AccessPolicyUpdater', () => {
		it('allows clearing roleId, cargoId and unidadId to null without calling existence checkers', async () => {
			const id = randomUUID()
			const groupId = randomUUID()
			const roleId = 2
			const cargoId = randomUUID()
			const unidadId = randomUUID()
			const accessPolicyRepository = {
				findById: jest.fn().mockResolvedValue({
					id,
					name: 'Soporte Especial',
					roleId,
					cargoId,
					unidadId,
					priority: 5,
					allowedCategoryIds: null,
					permissionsGroups: [{ id: groupId, name: 'Grupo 1' }],
					version: 1
				}),
				findByName: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const roleRepository = { findById: jest.fn() }
			const cargoRepository = { findByIds: jest.fn() }
			const unidadRepository = { findByIds: jest.fn() }
			const eventBus = createEventBus()

			const updater = new AccessPolicyUpdater({
				accessPolicyRepository: accessPolicyRepository as never,
				permissionGroupRepository: { findByIds: jest.fn().mockResolvedValue([{ id: groupId }]) } as never,
				roleRepository: roleRepository as never,
				unidadRepository: unidadRepository as never,
				cargoRepository: cargoRepository as never,
				eventBus
			})

			await updater.run({
				id,
				params: {
					name: '  Soporte Especial  ',
					roleId: null,
					cargoId: null,
					unidadId: null,
					priority: 5,
					permissionGroupIds: [groupId],
					version: 1
				}
			})

			expect(roleRepository.findById).not.toHaveBeenCalled()
			expect(cargoRepository.findByIds).not.toHaveBeenCalled()
			expect(unidadRepository.findByIds).not.toHaveBeenCalled()
			expect(accessPolicyRepository.findByName).not.toHaveBeenCalled()
			expect(accessPolicyRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					name: 'Soporte Especial',
					roleId: null,
					cargoId: null,
					unidadId: null
				})
			)
		})
	})

	describe('#5 Evitar escrituras y eventos fantasma en N:M', () => {
		it('CargoUpdater skips save and event publish when unidades ids are equivalent', async () => {
			const cargoId = randomUUID()
			const u1 = randomUUID()
			const u2 = randomUUID()
			const cargoRepository = {
				findById: jest.fn().mockResolvedValue({
					id: cargoId,
					name: 'Analista',
					unidades: [
						{ id: u1, name: 'U1' },
						{ id: u2, name: 'U2' }
					],
					version: 0
				}),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const unidadRepository = { findByIds: jest.fn() }
			const eventBus = createEventBus()

			const updater = new CargoUpdater({
				cargoRepository: cargoRepository as never,
				unidadRepository: unidadRepository as never,
				eventBus
			})

			await updater.run({ id: cargoId, params: { unidades: [u2, u1, u2] } })

			expect(unidadRepository.findByIds).not.toHaveBeenCalled()
			expect(cargoRepository.save).not.toHaveBeenCalled()
			expect(eventBus.publish).not.toHaveBeenCalled()
		})

		it('UnidadUpdater skips save and event publish when cargos ids are equivalent', async () => {
			const unidadId = randomUUID()
			const c1 = randomUUID()
			const c2 = randomUUID()
			const unidadRepository = {
				findById: jest.fn().mockResolvedValue({
					id: unidadId,
					name: 'Gerencia TI',
					level: 3,
					centroDeCosto: 'CC-1',
					codigoInterno: '001',
					isUnitActive: true,
					parentId: null,
					full_chain: null,
					cargos: [
						{ id: c1, name: 'C1' },
						{ id: c2, name: 'C2' }
					],
					version: 0
				}),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const cargoRepository = { findByIds: jest.fn() }
			const eventBus = createEventBus()

			const updater = new UnidadUpdater({
				unidadRepository: unidadRepository as never,
				cargoRepository: cargoRepository as never,
				eventBus
			})

			await updater.run({ id: unidadId, params: { cargos: [c2, c1, c1] } })

			expect(cargoRepository.findByIds).not.toHaveBeenCalled()
			expect(unidadRepository.save).not.toHaveBeenCalled()
			expect(eventBus.publish).not.toHaveBeenCalled()
		})
	})

	describe('#6a Integridad referencial en borrados', () => {
		const buildEmployeeDto = (id: string) => ({
			id,
			userName: 'jperez',
			type: EmployeeTypesEnum.REGULAR,
			name: 'Juan',
			lastName: 'Perez',
			email: 'juan.perez@bnc.com',
			isStillWorking: true,
			employeeCode: 1001,
			nationality: Nationalities.V,
			cedula: 19000001,
			locationId: null,
			unidadId: null,
			cargoId: null,
			extension: [],
			phone: [],
			version: 0
		})

		it('EmployeeRemover returns 409 when employee has assigned devices or linked users', async () => {
			const id = randomUUID()
			const eventBus = createEventBus()
			const employeeRepository = {
				findById: jest.fn().mockResolvedValue(buildEmployeeDto(id)),
				countDependencies: jest.fn().mockResolvedValueOnce({ assignedDevices: 2, linkedUsers: 0 }),
				remove: jest.fn().mockResolvedValue(undefined)
			}
			const remover = new EmployeeRemover({ employeeRepository: employeeRepository as never, eventBus })

			await expect(remover.run({ id })).rejects.toMatchObject({ statusCode: 409 })
			expect(employeeRepository.remove).not.toHaveBeenCalled()

			employeeRepository.countDependencies.mockResolvedValueOnce({ assignedDevices: 0, linkedUsers: 1 })
			await expect(remover.run({ id })).rejects.toBeInstanceOf(ApiError)
			expect(employeeRepository.remove).not.toHaveBeenCalled()
		})

		it('EmployeeRemover removes employee when there are no dependencies', async () => {
			const id = randomUUID()
			const eventBus = createEventBus()
			const employeeRepository = {
				findById: jest.fn().mockResolvedValue(buildEmployeeDto(id)),
				countDependencies: jest.fn().mockResolvedValue({ assignedDevices: 0, linkedUsers: 0 }),
				remove: jest.fn().mockResolvedValue(undefined)
			}
			const remover = new EmployeeRemover({ employeeRepository: employeeRepository as never, eventBus })

			await remover.run({ id })
			expect(employeeRepository.remove).toHaveBeenCalledWith(id)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})

		it('PermissionRemover returns 409 when assigned to groups and removes when unassigned', async () => {
			const id = randomUUID()
			const eventBus = createEventBus()
			const permissionRepository = {
				findById: jest.fn().mockResolvedValue({ id, name: 'devices:read', description: 'Leer dispositivos' }),
				countAssignedGroups: jest.fn().mockResolvedValueOnce(2),
				remove: jest.fn().mockResolvedValue(undefined)
			}
			const remover = new PermissionRemover({ permissionRepository: permissionRepository as never, eventBus })

			await expect(remover.run({ id })).rejects.toMatchObject({ statusCode: 409 })
			expect(permissionRepository.remove).not.toHaveBeenCalled()

			permissionRepository.countAssignedGroups.mockResolvedValueOnce(0)
			await remover.run({ id })
			expect(permissionRepository.remove).toHaveBeenCalledWith(id)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})
	})

	describe('#6b Concurrencia optimista en Unidad, Cargo y PermissionGroup', () => {
		it('UnidadUpdater rejects stale version with 409 and saves matching version', async () => {
			const id = randomUUID()
			const unidadRepository = {
				findById: jest.fn().mockResolvedValue({
					id,
					name: 'Operaciones',
					level: 2,
					centroDeCosto: 'CC-20',
					codigoInterno: '020',
					isUnitActive: true,
					parentId: null,
					full_chain: null,
					cargos: [],
					version: 4
				}),
				findByName: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const updater = new UnidadUpdater({
				unidadRepository: unidadRepository as never,
				cargoRepository: {} as never,
				eventBus: createEventBus()
			})

			await expect(updater.run({ id, params: { name: 'Operaciones Sur', version: 3 } })).rejects.toThrow(
				OptimisticConcurrencyError
			)
			expect(unidadRepository.save).not.toHaveBeenCalled()

			await updater.run({ id, params: { name: 'Operaciones Sur', version: 4 } })
			expect(unidadRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ name: 'Operaciones Sur', version: 4 })
			)
		})

		it('CargoUpdater rejects stale version with 409 and saves matching version', async () => {
			const id = randomUUID()
			const cargoRepository = {
				findById: jest.fn().mockResolvedValue({ id, name: 'Coordinador', unidades: [], version: 2 }),
				findByName: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const updater = new CargoUpdater({
				cargoRepository: cargoRepository as never,
				unidadRepository: {} as never,
				eventBus: createEventBus()
			})

			await expect(updater.run({ id, params: { name: 'Coordinador Senior', version: 1 } })).rejects.toThrow(
				OptimisticConcurrencyError
			)
			expect(cargoRepository.save).not.toHaveBeenCalled()

			await updater.run({ id, params: { name: 'Coordinador Senior', version: 2 } })
			expect(cargoRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ name: 'Coordinador Senior', version: 2 })
			)
		})

		it('PermissionGroupUpdater rejects stale version with 409 and saves matching version', async () => {
			const id = randomUUID()
			const permissionGroupRepository = {
				findById: jest.fn().mockResolvedValue({
					id,
					name: 'Soporte',
					description: 'Grupo soporte',
					permissions: [],
					version: 7
				}),
				findByName: jest.fn().mockResolvedValue(null),
				save: jest.fn().mockResolvedValue(undefined)
			}
			const updater = new PermissionGroupUpdater({
				permissionGroupRepository: permissionGroupRepository as never,
				permissionRepository: {} as never,
				eventBus: createEventBus()
			})

			await expect(updater.run({ id, params: { description: 'Grupo actualizado', version: 6 } })).rejects.toThrow(
				OptimisticConcurrencyError
			)
			expect(permissionGroupRepository.save).not.toHaveBeenCalled()

			await updater.run({ id, params: { description: 'Grupo actualizado', version: 7 } })
			expect(permissionGroupRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({ description: 'Grupo actualizado', version: 7 })
			)
		})
	})
})
