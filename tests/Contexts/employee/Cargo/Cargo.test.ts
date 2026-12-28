import { randomUUID } from 'node:crypto'
import { Cargo } from '../../../../src/Contexts/employee/Cargo/domain/entity/Cargo'
import { CargoCreator } from '../../../../src/Contexts/employee/Cargo/application/CargoCreator'
import { CargoCreatedDomainEvent } from '../../../../src/Contexts/employee/Cargo/domain/event/CargoCreatedDomainEvent'
import { CargoAlreadyExistError } from '../../../../src/Contexts/employee/Cargo/domain/errors/CargoAlreadyExistError'
import { type CargoRepository } from '../../../../src/Contexts/employee/Cargo/domain/repository/CargoRepository'
import { type UnidadRepository } from '../../../../src/Contexts/employee/Unidad/domain/repository/UnidadRepository'
import { type EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'

describe('Cargo Domain & CargoCreator', () => {
	it('should create Cargo entity, convert primitives and emit CargoCreatedDomainEvent', () => {
		const unidadId = randomUUID()
		const cargo = Cargo.create({ name: 'Analista de Soporte', unidades: [unidadId] })

		expect(cargo.toPrimitives()).toEqual({
			id: cargo.idValue,
			name: 'Analista de Soporte',
			unidades: [unidadId],
			version: 0
		})
		const events = cargo.pullDomainEvents()
		expect(events).toHaveLength(1)
		expect(events[0]).toBeInstanceOf(CargoCreatedDomainEvent)
	})

	it('should reconstruct Cargo from primitives DTO deduplicating unidades', () => {
		const id = randomUUID()
		const unidadId = randomUUID()
		const cargo = Cargo.fromPrimitives({
			id,
			name: 'Coordinador',
			unidades: [{ id: unidadId } as never]
		})

		expect(cargo.idValue).toBe(id)
		expect(cargo.unidadesValue).toEqual([unidadId])
	})

	describe('CargoCreator', () => {
		let cargoRepository: jest.Mocked<CargoRepository>
		let unidadRepository: jest.Mocked<UnidadRepository>
		let eventBus: jest.Mocked<EventBus>
		let creator: CargoCreator

		beforeEach(() => {
			cargoRepository = {
				save: jest.fn(),
				findByName: jest.fn().mockResolvedValue(null)
			} as unknown as jest.Mocked<CargoRepository>
			unidadRepository = {
				findByIds: jest.fn().mockImplementation(async (ids: string[]) => ids.map(id => ({ id })))
			} as unknown as jest.Mocked<UnidadRepository>
			eventBus = { publish: jest.fn(), addSubscribers: jest.fn() } as unknown as jest.Mocked<EventBus>
			creator = new CargoCreator({ cargoRepository, unidadRepository, eventBus })
		})

		it('should create cargo deduplicating unidades and publish events', async () => {
			const unidadId = randomUUID()
			await creator.run({ params: { name: 'Especialista TI', unidades: [unidadId, unidadId] } })

			expect(unidadRepository.findByIds).toHaveBeenCalledWith([unidadId])
			expect(cargoRepository.save).toHaveBeenCalledWith(
				expect.objectContaining({
					name: 'Especialista TI',
					unidades: [unidadId]
				})
			)
			expect(eventBus.publish).toHaveBeenCalledTimes(1)
		})

		it('should throw CargoAlreadyExistError if name already exists', async () => {
			cargoRepository.findByName.mockResolvedValue({ id: randomUUID(), name: 'Duplicado' } as never)

			await expect(creator.run({ params: { name: 'Duplicado', unidades: [] } })).rejects.toThrow(
				CargoAlreadyExistError
			)
			expect(cargoRepository.save).not.toHaveBeenCalled()
		})
	})
})
