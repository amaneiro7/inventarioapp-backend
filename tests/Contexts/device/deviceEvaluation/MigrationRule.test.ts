import { MigrationRule } from '../../../../src/Contexts/Device/features/deviceEvaluation/domain/entity/MigrationRule'
import { MigrationRuleId } from '../../../../src/Contexts/Device/features/deviceEvaluation/domain/valueObject/MigrationRuleId'
import { type DeviceComputerDto } from '../../../../src/Contexts/Device/Device/domain/dto/Computer.dto'
import { type MigrationRuleDto } from '../../../../src/Contexts/Device/features/deviceEvaluation/domain/entity/MigrationRule.dto'

describe('MigrationRule', () => {
	const validId = MigrationRuleId.random().value
	const processorId = MigrationRuleId.random().value
	const osVersionId = 'win10-22h2'

	const buildRuleDto = (): MigrationRuleDto =>
		({
			id: validId,
			minRamGb: 8,
			minDiskGb: 256,
			isActive: true,
			approvedProcessors: [{ id: processorId, name: 'Intel Core i5' }],
			approvedOperatingSystems: [{ id: osVersionId, name: 'Windows 10 22H2' }]
		}) as unknown as MigrationRuleDto

	it('should create a MigrationRule with approvedProcessors and approvedOperatingSystems', () => {
		const rule = MigrationRule.create({
			minRamGb: 8,
			minDiskGb: 256,
			isActive: true,
			approvedProcessors: [processorId],
			approvedOperatingSystems: [osVersionId]
		})

		expect(rule.idValue).toBeDefined()
		expect(rule.minRamGbValue).toBe(8)
		expect(rule.minDiskGbValue).toBe(256)
		expect(rule.isActiveValue).toBe(true)
		expect(rule.approvedProcessorValue).toEqual([processorId])
		expect(rule.approvedOperatingSystemValue).toEqual([osVersionId])
	})

	it('should reconstruct a MigrationRule from primitives DTO', () => {
		const rule = MigrationRule.fromPrimitives(buildRuleDto())

		expect(rule.idValue).toBe(validId)
		expect(rule.approvedProcessorValue).toEqual([processorId])
		expect(rule.approvedOperatingSystemValue).toEqual([osVersionId])
	})

	it('should evaluate a computer as apto when RAM, Disk, and Processor match', () => {
		const rule = MigrationRule.fromPrimitives(buildRuleDto())
		const computerDto = {
			memoryRamCapacity: 16,
			hardDriveCapacity: { name: '512' },
			processorId,
			processor: { name: 'Intel Core i5' }
		} as unknown as DeviceComputerDto

		const result = rule.evaluateDeviceCompatibility(computerDto)

		expect(result.isApto).toBe(true)
		expect(result.isRamOk).toBe(true)
		expect(result.isDiskOk).toBe(true)
		expect(result.isProcessorOk).toBe(true)
		expect(result.reasons).toHaveLength(0)
	})

	it('should evaluate a computer as no apto when RAM, Disk, or Processor fail requirements', () => {
		const rule = MigrationRule.fromPrimitives(buildRuleDto())
		const computerDto = {
			memoryRamCapacity: 4,
			hardDriveCapacity: { name: '120' },
			processorId: MigrationRuleId.random().value,
			processor: { name: 'Intel Celeron' }
		} as unknown as DeviceComputerDto

		const result = rule.evaluateDeviceCompatibility(computerDto)

		expect(result.isApto).toBe(false)
		expect(result.isRamOk).toBe(false)
		expect(result.isDiskOk).toBe(false)
		expect(result.isProcessorOk).toBe(false)
		expect(result.reasons).toHaveLength(3)
	})

	it('should parse numeric disk capacities containing unit suffixes', () => {
		const rule = MigrationRule.fromPrimitives(buildRuleDto())
		const computerDto = {
			memoryRamCapacity: 16,
			hardDriveCapacity: { name: '512 GB' },
			processorId,
			processor: { name: 'Intel Core i5' }
		} as unknown as DeviceComputerDto

		const result = rule.evaluateDeviceCompatibility(computerDto)

		expect(result.isApto).toBe(true)
		expect(result.isDiskOk).toBe(true)
		expect(result.reasons).toHaveLength(0)
	})

	it('should fallback disk capacity to 0 when hardDriveCapacity name is non-numeric', () => {
		const rule = MigrationRule.fromPrimitives(buildRuleDto())
		const computerDto = {
			memoryRamCapacity: 16,
			hardDriveCapacity: { name: 'N/A' },
			processorId,
			processor: { name: 'Intel Core i5' }
		} as unknown as DeviceComputerDto

		const result = rule.evaluateDeviceCompatibility(computerDto)

		expect(result.isApto).toBe(false)
		expect(result.isDiskOk).toBe(false)
		expect(result.reasons).toHaveLength(1)
	})
})
