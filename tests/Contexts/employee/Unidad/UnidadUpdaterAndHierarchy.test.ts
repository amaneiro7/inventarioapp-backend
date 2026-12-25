import { UnidadUpdater } from '../../../../src/Contexts/employee/Unidad/application/UnidadUpdater'
import { UnidadHierarchyValidator } from '../../../../src/Contexts/employee/Unidad/domain/service/UnidadHierarchyValidator'
import { UnidadHierarchyViolationError } from '../../../../src/Contexts/employee/Unidad/domain/errors/UnidadHierarchyViolationError'
import { UnidadId } from '../../../../src/Contexts/employee/Unidad/domain/valueObject/UnidadId'
import { SequelizeUnidadRepository } from '../../../../src/Contexts/employee/Unidad/infrastructure/sequelize/SequelizeUnidadRepository'
import { UnidadModel } from '../../../../src/Contexts/employee/Unidad/infrastructure/sequelize/UnidadSchema'
import { sequelize } from '../../../../src/Contexts/Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import type { UnidadDto } from '../../../../src/Contexts/employee/Unidad/domain/entity/Unidad.dto'
import type { UnidadRepository } from '../../../../src/Contexts/employee/Unidad/domain/repository/UnidadRepository'
import type { CargoRepository } from '../../../../src/Contexts/employee/Cargo/domain/repository/CargoRepository'
import type { EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'
import type { CacheService } from '../../../../src/Contexts/Shared/domain/CacheService'

const buildUnidadDto = (overrides: Partial<UnidadDto> = {}): UnidadDto => ({
	id: UnidadId.random().value,
	name: 'Gerencia de Tecnología',
	level: 3,
	centroDeCosto: 'CC-100',
	codigoInterno: '001',
	isUnitActive: true,
	parentId: UnidadId.random().value,
	full_chain: null,
	cargos: [],
	...overrides
})

describe('UnidadUpdater & UnidadHierarchyValidator & SequelizeUnidadRepository', () => {
	afterEach(() => {
		jest.restoreAllMocks()
	})

	describe('UnidadUpdater', () => {
		let unidadRepository: jest.Mocked<UnidadRepository>
		let cargoRepository: jest.Mocked<CargoRepository>
		let eventBus: jest.Mocked<EventBus>
		let updater: UnidadUpdater

		beforeEach(() => {
			unidadRepository = {
				findById: jest.fn(),
				findByParentId: jest.fn().mockResolvedValue([]),
				findByIds: jest.fn(),
				findByCodigoInterno: jest.fn(),
				findByCentroDeCosto: jest.fn(),
				findByName: jest.fn(),
				searchAll: jest.fn(),
				save: jest.fn().mockResolvedValue(undefined),
				remove: jest.fn(),
				getUnidadesFullChains: jest.fn()
			} as unknown as jest.Mocked<UnidadRepository>
			cargoRepository = {} as jest.Mocked<CargoRepository>
			eventBus = {
				publish: jest.fn().mockResolvedValue(undefined),
				addSubscribers: jest.fn()
			} as unknown as jest.Mocked<EventBus>
			updater = new UnidadUpdater({ unidadRepository, cargoRepository, eventBus })
		})

		it('deactivates an active unidad when isUnitActive is false', async () => {
			const existing = buildUnidadDto({ isUnitActive: true })
			unidadRepository.findById.mockResolvedValue(existing)

			await updater.run({
				id: existing.id,
				params: { isUnitActive: false }
			})

			expect(unidadRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: existing.id,
					isUnitActive: false
				})
			)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
			const [events] = eventBus.publish.mock.calls[0]
			const updatedEvent = events[0] as unknown as {
				changes: Array<{ field: string; oldValue: unknown; newValue: unknown }>
			}
			expect(updatedEvent.changes).toEqual([{ field: 'isUnitActive', oldValue: true, newValue: false }])
		})

		it('validates hierarchy when only level changes and does not push parentId to changes', async () => {
			const parentId = UnidadId.random().value
			const existing = buildUnidadDto({ level: 3, parentId })
			unidadRepository.findById.mockResolvedValue(existing)
			const validateSpy = jest.spyOn(UnidadHierarchyValidator.prototype, 'validate').mockResolvedValue()

			await updater.run({
				id: existing.id,
				params: { level: 4 }
			})

			expect(validateSpy).toHaveBeenCalledWith(4, parentId, existing.id)
			expect(unidadRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: existing.id,
					level: 4,
					parentId
				})
			)
			const [events] = eventBus.publish.mock.calls[0]
			const updatedEvent = events[0] as unknown as {
				changes: Array<{ field: string; oldValue: unknown; newValue: unknown }>
			}
			expect(updatedEvent.changes).toEqual([{ field: 'level', oldValue: 3, newValue: 4 }])
		})

		it('validates hierarchy and updates parentId when parentId changes', async () => {
			const oldParentId = UnidadId.random().value
			const newParentId = UnidadId.random().value
			const existing = buildUnidadDto({ level: 4, parentId: oldParentId })
			unidadRepository.findById.mockResolvedValue(existing)
			const validateSpy = jest.spyOn(UnidadHierarchyValidator.prototype, 'validate').mockResolvedValue()

			await updater.run({
				id: existing.id,
				params: { parentId: newParentId }
			})

			expect(validateSpy).toHaveBeenCalledWith(4, newParentId, existing.id)
			expect(unidadRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					id: existing.id,
					level: 4,
					parentId: newParentId
				})
			)
			const [events] = eventBus.publish.mock.calls[0]
			const updatedEvent = events[0] as unknown as {
				changes: Array<{ field: string; oldValue: unknown; newValue: unknown }>
			}
			expect(updatedEvent.changes).toEqual([{ field: 'parentId', oldValue: oldParentId, newValue: newParentId }])
		})
	})

	describe('UnidadHierarchyValidator', () => {
		let unidadRepository: jest.Mocked<UnidadRepository>
		let validator: UnidadHierarchyValidator

		beforeEach(() => {
			unidadRepository = {
				findById: jest.fn(),
				findByParentId: jest.fn().mockResolvedValue([])
			} as unknown as jest.Mocked<UnidadRepository>
			validator = new UnidadHierarchyValidator(unidadRepository)
		})

		it('rejects self-reference with UnidadHierarchyViolationError (400)', async () => {
			const id = UnidadId.random().value

			await expect(validator.validate(3, id, id)).rejects.toMatchObject({
				name: UnidadHierarchyViolationError.name,
				statusCode: 400
			})
		})

		it('rejects when parent level is equal or inferior to child level', async () => {
			const parent = buildUnidadDto({ level: 3 })
			unidadRepository.findById.mockResolvedValue(parent)

			await expect(validator.validate(3, parent.id)).rejects.toBeInstanceOf(UnidadHierarchyViolationError)
			await expect(validator.validate(2, parent.id)).rejects.toBeInstanceOf(UnidadHierarchyViolationError)
		})

		it('rejects when a direct child has level equal or superior to the new level', async () => {
			const currentId = UnidadId.random().value
			const parent = buildUnidadDto({ level: 1 })
			const child = buildUnidadDto({ level: 4, parentId: currentId })
			unidadRepository.findById.mockResolvedValue(parent)
			unidadRepository.findByParentId.mockResolvedValue([child])

			await expect(validator.validate(4, parent.id, currentId)).rejects.toBeInstanceOf(
				UnidadHierarchyViolationError
			)
			await expect(validator.validate(5, parent.id, currentId)).rejects.toBeInstanceOf(
				UnidadHierarchyViolationError
			)
		})

		it('allows a valid hierarchy update when parent level < newLevel and children levels > newLevel', async () => {
			const currentId = UnidadId.random().value
			const parent = buildUnidadDto({ level: 2 })
			const child = buildUnidadDto({ level: 5, parentId: currentId })
			unidadRepository.findById.mockResolvedValue(parent)
			unidadRepository.findByParentId.mockResolvedValue([child])

			await expect(validator.validate(3, parent.id, currentId)).resolves.toBeUndefined()
		})
	})

	describe('SequelizeUnidadRepository', () => {
		const createRepo = () => {
			const cache = {
				getCachedData: jest.fn(({ fetchFunction }) => fetchFunction()),
				removeCachedData: jest.fn().mockResolvedValue(undefined)
			} as unknown as CacheService
			return new SequelizeUnidadRepository({ cache })
		}

		it('getTree uses real columns (level), depth guard, and sort_path without tipo_unidad or range_level', async () => {
			const repo = createRepo()
			const querySpy = jest.spyOn(sequelize, 'query').mockResolvedValue([])

			await repo.getTree()

			expect(querySpy).toHaveBeenCalledTimes(1)
			const sql = querySpy.mock.calls[0][0] as string
			expect(sql).toContain('level')
			expect(sql).toContain('uh.depth < 20')
			expect(sql).toContain('ORDER BY sort_path')
			expect(sql).not.toContain('tipo_unidad')
			expect(sql).not.toContain('range_level')
		})

		it('getUnidadesFullChains includes depth guard and maps rows to UnidadChainResult', async () => {
			const repo = createRepo()
			const id = UnidadId.random().value
			const originalDescriptor = Object.getOwnPropertyDescriptor(UnidadModel, 'sequelize')
			const mockSequelize = {
				query: jest.fn().mockResolvedValue([
					{
						original_unidad_id: id,
						full_chain_path: 'Directiva > VP TI > Gerencia'
					}
				])
			}
			Object.defineProperty(UnidadModel, 'sequelize', {
				value: mockSequelize,
				configurable: true
			})

			try {
				const result = await repo.getUnidadesFullChains([id])

				const sql = mockSequelize.query.mock.calls[0][0] as string
				expect(sql).toContain('uh.depth < 20')
				expect(result.get(id)).toEqual({
					pathString: 'Directiva > VP TI > Gerencia',
					pathArray: ['Directiva', 'VP TI', 'Gerencia']
				})
			} finally {
				if (originalDescriptor) {
					Object.defineProperty(UnidadModel, 'sequelize', originalDescriptor)
				} else {
					Reflect.deleteProperty(UnidadModel, 'sequelize')
				}
			}
		})
	})
})
