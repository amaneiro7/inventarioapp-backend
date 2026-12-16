import { randomUUID } from 'node:crypto'
import { Processor } from '../../../src/Contexts/Features/Processor/domain/entity/Processor'
import { OperatingSystem } from '../../../src/Contexts/Features/OperatingSystem/OperatingSystem/domain/entity/OperatingSystem'
import { OperatingSystemFamily } from '../../../src/Contexts/Features/OperatingSystem/OperatingSystemFamily/domain/entity/OperatingSystemFamily'
import { ProcessorCreatedDomainEvent } from '../../../src/Contexts/Features/Processor/domain/event/ProcessorCreatedDomainEvent'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'

describe('Features Domain (Processor & OperatingSystem)', () => {
	describe('Processor', () => {
		it('should create a valid Processor with normalized name and emit ProcessorCreatedDomainEvent', () => {
			const processor = Processor.create({
				productCollection: 'Intel Core i5',
				numberModel: '12400',
				cores: 6,
				threads: true,
				frequency: '2.50 GHz'
			})

			expect(processor.coresValue).toBe(6)
			expect(processor.frequencyValue).toBe(2.5)
			expect(processor.toPrimitives().frequency).toBe(2.5)
			expect(processor.nameValue).toContain('Intel Core i5')
			expect(processor.nameValue).toContain('12400')
			expect(processor.pullDomainEvents()[0]).toBeInstanceOf(ProcessorCreatedDomainEvent)
		})

		it('should reject invalid core count (odd > 1 or out of bounds) and invalid frequency', () => {
			expect(() =>
				Processor.create({
					productCollection: 'Intel Core i3',
					numberModel: '10100',
					cores: 3, // impar != 1
					threads: true,
					frequency: '3.0 GHz'
				})
			).toThrow(InvalidArgumentError)

			expect(() =>
				Processor.create({
					productCollection: 'Intel Core i3',
					numberModel: '10100',
					cores: 4,
					threads: true,
					frequency: '9.5 GHz' // mayor al máximo 6 GHz
				})
			).toThrow(InvalidArgumentError)
		})
	})

	describe('OperatingSystem & OperatingSystemFamily', () => {
		it('should reconstruct and serialize OperatingSystemFamily and OperatingSystem primitives', () => {
			const familyId = randomUUID()
			const family = OperatingSystemFamily.fromPrimitives({
				id: familyId,
				name: 'Windows 11'
			})
			expect(family.toPrimitives()).toEqual({ id: familyId, name: 'Windows 11' })

			const os = OperatingSystem.fromPrimitives({
				id: 'win11-23h2',
				name: 'Windows 11 Pro 23H2',
				buildNumber: '22631',
				version: '23H2',
				operatingSystemFamilyId: familyId,
				operatingSystemfamily: { id: familyId, name: 'Windows 11' }
			})

			expect(os.toPrimitives()).toEqual({
				id: 'win11-23h2',
				name: 'Windows 11 Pro 23H2',
				buildNumber: '22631',
				version: '23H2',
				operatingSystemFamilyId: familyId
			})
		})
	})
})
