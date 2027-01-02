import { Uuid } from '../../../../../src/Contexts/Shared/domain/value-object/Uuid'
import { CategoryValues } from '../../../../../src/Contexts/Category/Category/domain/CategoryOptions'
import { type ModelDependencies } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/entity/ModelDependencies'
import { ModelSeries } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/entity/ModelSeries'
import { ComputerModels } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/entity/ComputerModels'
import { LaptopsModels } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/entity/LaptopsModels'
import { MonitorModels } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/entity/MonitorModels'
import { CategoryName } from '../../../../../src/Contexts/Category/Category/domain/valueObject/CategoryName'
import { MainCategoryList } from '../../../../../src/Contexts/Category/MainCategory/domain/MainCategoryDefaultData'
import { ModelSeriesCreatedDomainEvent } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/event/ModelSeriesCreatedDomainEvent'
import { ModelSeriesRenamedDomainEvent } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/event/ModelSeriesRenamedDomainEvent'
import { ProcessorDoesNotExistError } from '../../../../../src/Contexts/Features/Processor/domain/errors/ProcessorDoesNotExistError'
import { ModelSeriesProcessorAddedDomainEvent } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/event/ModelSeriesProcessorAddedDomainEvent'
import { ModelSeriesProcessorRemovedDomainEvent } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/event/ModelSeriesProcessorRemovedDomainEvent'
import { MemoryRamTypeDoesNotExistError } from '../../../../../src/Contexts/Features/MemoryRam/MemoryRamType/domain/errors/MemoryRamTypeDoesNotExistError'
import { ModelSeriesDto } from '../../../../../src/Contexts/ModelSeries/ModelSeries/domain/dto/ModelSeries.dto'

// --- Mock de Dependencias ---
// Creamos mocks para los repositorios que la entidad necesita para sus validaciones.
const mockModelSeriesRepository = {
	findByNameAndBrand: jest.fn()
}
const mockProcessorRepository = {
	findByIds: jest.fn()
}
const mockMemoryRamTypeRepository = {
	findById: jest.fn()
}

const dependencies: ModelDependencies = {
	modelSeriesRepository: mockModelSeriesRepository as any,
	processorRepository: mockProcessorRepository as any,
	memoryRamTypeRepository: mockMemoryRamTypeRepository as any,
	// Añade otros repositorios si son necesarios para otros tests
	inputTypeRepository: {} as any,
	categoryRepository: {} as any,
	brandRepository: {} as any
}

describe('ModelSeries Aggregate', () => {
	beforeEach(() => {
		// Limpiamos los mocks antes de cada test para evitar interferencias
		jest.clearAllMocks()
	})

	// --- Tests para la clase base: ModelSeries ---
	describe('ModelSeries', () => {
		it('should create a ModelSeries instance and record a created event', () => {
			const params = {
				name: 'Generic Model',
				categoryId: Uuid.random().value,
				brandId: Uuid.random().value,
				generic: true,
				processors: []
			}
			const model = ModelSeries.create(params)

			expect(model).toBeInstanceOf(ModelSeries)
			expect(model.nameValue).toBe(params.name)

			const events = model.pullDomainEvents()
			expect(events).toHaveLength(1)
			expect(events[0]).toBeInstanceOf(ModelSeriesCreatedDomainEvent)
		})

		it('should correctly report changes when name is updated', async () => {
			const modelDto: ModelSeriesDto = {
				id: Uuid.random().value,
				name: 'Old Name',
				categoryId: Uuid.random().value,
				brandId: Uuid.random().value,
				generic: false,
				processors: [],
				modelComputer: null,
				modelLaptop: null,
				modelKeyboard: null,
				modelMouse: null,
				modelMonitor: null,
				modelPrinter: null,
				brand: {
					name: 'Brand X',
					id: Uuid.random().value,
					categories: []
				},
				category: {
					name: 'Category Y',
					id: Uuid.random().value,
					mainCategoryId: Uuid.random().value,
					mainCategory: {
						id: Uuid.random().value,
						name: 'Main Category Z'
					}
				},
				createdAt: new Date(),
				updatedAt: new Date()
			}
			const model = ModelSeries.fromPrimitives(modelDto)

			// Mock para la validación de unicidad
			mockModelSeriesRepository.findByNameAndBrand.mockResolvedValue(null)

			const changes = await model.update({ name: 'New Name' }, dependencies)

			expect(changes).toHaveLength(1)
			expect(changes[0]).toEqual({
				field: 'name',
				oldValue: 'Old Name',
				newValue: 'New Name'
			})

			const events = model.pullDomainEvents()
			expect(events.some(e => e instanceof ModelSeriesRenamedDomainEvent)).toBe(true)
		})
	})

	// --- Tests para la subclase: ComputerModels ---
	describe('ComputerModels', () => {
		const computerParams = {
			name: 'Power PC 1000',
			categoryId: CategoryValues.COMPUTADORAS,
			brandId: Uuid.random().value,
			generic: false,
			memoryRamTypeId: Uuid.random().value,
			memoryRamSlotQuantity: 4,
			hasBluetooth: true,
			hasWifiAdapter: true,
			hasDVI: false,
			hasHDMI: true,
			hasVGA: true,
			processors: [Uuid.random().value]
		}

		it('should update computer-specific properties and return changes', async () => {
			const model = ComputerModels.create(computerParams)
			const newMemoryRamTypeId = Uuid.random().value

			// Mock para la validación de existencia
			mockMemoryRamTypeRepository.findById.mockResolvedValue({ id: newMemoryRamTypeId })

			const changes = await model.update(
				{ memoryRamTypeId: newMemoryRamTypeId, hasBluetooth: false },
				dependencies
			)

			expect(changes).toHaveLength(2)
			expect(changes).toContainEqual({
				field: 'memoryRamTypeId',
				oldValue: computerParams.memoryRamTypeId,
				newValue: newMemoryRamTypeId
			})
			expect(changes).toContainEqual({
				field: 'hasBluetooth',
				oldValue: true,
				newValue: false
			})
		})

		it('should throw ModelSeriesCategoryMismatchError if category is not computer/allinone/server', () => {
			expect(() => ComputerModels.create({ ...computerParams, categoryId: CategoryValues.MONITORES })).toThrow()
		})

		it('should add and remove processors and record domain events', () => {
			const initialProcessor = Uuid.random().value
			const processorToRemove = initialProcessor
			const processorToAdd = Uuid.random().value

			const model = ComputerModels.create({ ...computerParams, processors: [initialProcessor] })

			const changes = model.update({ processors: [processorToAdd] })

			// Verificamos que se detectó el cambio en la lista de procesadores
			expect(changes).toContainEqual({
				field: 'processors',
				oldValue: [initialProcessor],
				newValue: [processorToAdd]
			})

			const events = model.pullDomainEvents()
			// Verificamos que se registraron los eventos correctos de añadir y quitar
			expect(events.some(e => e instanceof ModelSeriesProcessorAddedDomainEvent)).toBe(true)
			expect(events.some(e => e instanceof ModelSeriesProcessorRemovedDomainEvent)).toBe(true)

			const addedEvent = events.find(
				e => e instanceof ModelSeriesProcessorAddedDomainEvent
			) as ModelSeriesProcessorAddedDomainEvent
			const removedEvent = events.find(
				e => e instanceof ModelSeriesProcessorRemovedDomainEvent
			) as ModelSeriesProcessorRemovedDomainEvent

			expect(addedEvent.processorId).toBe(processorToAdd)
			expect(removedEvent.processorId).toBe(processorToRemove)
		})

		it('should throw InvalidArgumentError if a processor ID to add is not a valid UUID', () => {
			const model = ComputerModels.create(computerParams)

			expect(() => model.update({ processors: ['invalid-processor-id'] })).toThrow()
		})
	})

	// --- Tests para la subclase: LaptopsModels ---
	describe('LaptopsModels', () => {
		it('should update laptop-specific properties', async () => {
			const laptopParams = {
				name: 'Laptop Pro',
				categoryId: CategoryValues.LAPTOPS,
				brandId: Uuid.random().value,
				generic: false,
				memoryRamTypeId: Uuid.random().value,
				memoryRamSlotQuantity: 2,
				hasBluetooth: true,
				hasWifiAdapter: true,
				hasDVI: false,
				hasHDMI: true,
				hasVGA: false,
				processors: [],
				batteryModel: 'BATT-123'
			}
			const model = LaptopsModels.create(laptopParams)

			const changes = await model.update({ batteryModel: 'BATT-456-NEW' }, dependencies)

			expect(changes).toHaveLength(1)
			expect(changes[0]).toEqual({
				field: 'batteryModel',
				oldValue: 'BATT-123',
				newValue: 'BATT-456-NEW'
			})
		})
	})

	// --- Tests para MonitorModels (Monitores y Televisores) ---
	describe('MonitorModels (Monitores y Televisores)', () => {
		const baseMonitorParams = {
			name: 'Smart TV 55 4K',
			categoryId: CategoryValues.TELEVISORES,
			brandId: Uuid.random().value,
			generic: false,
			screenSize: 55,
			hasDVI: false,
			hasHDMI: true,
			hasVGA: false
		}

		it('should recognize both MONITORES and TELEVISORES as monitor category, and reject UPS', () => {
			expect(MonitorModels.isMonitorCategory({ categoryId: CategoryValues.MONITORES })).toBe(true)
			expect(MonitorModels.isMonitorCategory({ categoryId: CategoryValues.TELEVISORES })).toBe(true)
			expect(MonitorModels.isMonitorCategory({ categoryId: CategoryValues.UPS })).toBe(false)
		})

		it('should allow creating a TELEVISORES model with screenSize 55 and 120 inches', () => {
			const tv55 = MonitorModels.create(baseMonitorParams)
			expect(tv55).toBeInstanceOf(MonitorModels)
			expect(tv55.screenSizeValue).toBe(55)
			expect(tv55.categoryValue).toBe(CategoryValues.TELEVISORES)

			const tv120 = MonitorModels.create({ ...baseMonitorParams, screenSize: 120 })
			expect(tv120.screenSizeValue).toBe(120)
		})

		it('should reject screenSize below 11 or above 120 inches', () => {
			expect(() => MonitorModels.create({ ...baseMonitorParams, screenSize: 10 })).toThrow()
			expect(() => MonitorModels.create({ ...baseMonitorParams, screenSize: 121 })).toThrow()
		})
	})

	// --- Tests para UPS y MainCategory POWER ---
	describe('UPS and CategoryName', () => {
		it('should create a generic ModelSeries for UPS under MainCategory POWER', () => {
			expect(MainCategoryList.POWER).toBe('6')
			expect(CategoryValues.UPS).toBe('27')

			const model = ModelSeries.create({
				name: 'APC Smart-UPS 1500VA',
				categoryId: CategoryValues.UPS,
				brandId: Uuid.random().value,
				generic: false,
				processors: []
			})

			expect(model).toBeInstanceOf(ModelSeries)
			expect(model.categoryValue).toBe(CategoryValues.UPS)
		})

		it('should accept CategoryName with 3 characters (UPS) and reject 2 characters', () => {
			expect(new CategoryName('UPS').value).toBe('UPS')
			expect(() => new CategoryName('TV')).toThrow()
		})
	})

	// --- Tests para Redes y Telecomunicaciones (MainCategory NETWORK) ---
	describe('Network and Telecom Categories', () => {
		it.each([
			[CategoryValues.SWITCHES, '28', 'Cisco Catalyst 2960'],
			[CategoryValues.ROUTERS, '29', 'Cisco ISR 4321'],
			[CategoryValues.ACCESSPOINTS, '30', 'Ubiquiti UniFi U6 Pro'],
			[CategoryValues.TELEFONOSVOIP, '31', 'Cisco IP Phone 7841']
		])('should create a generic ModelSeries for %s under MainCategory NETWORK', (categoryId, expectedId, name) => {
			expect(MainCategoryList.NETWORK).toBe('7')
			expect(categoryId).toBe(expectedId)
			expect(MonitorModels.isMonitorCategory({ categoryId })).toBe(false)

			const model = ModelSeries.create({
				name,
				categoryId,
				brandId: Uuid.random().value,
				generic: false,
				processors: []
			})

			expect(model).toBeInstanceOf(ModelSeries)
			expect(model.categoryValue).toBe(expectedId)
		})
	})
})
