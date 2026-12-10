import { MigrationRule } from '../../../../src/Contexts/Device/features/deviceEvaluation/domain/entity/MigrationRule'
import { MigrationRuleId } from '../../../../src/Contexts/Device/features/deviceEvaluation/domain/valueObject/MigrationRuleId'

describe('MigrationRule (with approvedOperatingSystems)', () => {
	const validId = MigrationRuleId.random().value
	const processorId = MigrationRuleId.random().value
	const osVersionId = 'win10-22h2'

	it('should create a MigrationRule with approvedProcessors and approvedOperatingSystems', () => {
		const rule = MigrationRule.fromPrimitives({
			id: validId,
			minRamGb: 8,
			minDiskGb: 256,
			isActive: true,
			approvedProcessors: [processorId],
			approvedOperatingSystems: [osVersionId]
		})

		expect(rule.idValue).toBe(validId)
		expect(rule.minRamGbValue).toBe(8)
		expect(rule.minDiskGbValue).toBe(256)
		expect(rule.isActiveValue).toBe(true)
		expect(rule.approvedProcessorValue).toEqual([processorId])
		expect(rule.approvedOperatingSystemValue).toEqual([osVersionId])
	})

	it('should evaluate a device as apto when RAM, Disk, Processor and OperatingSystemVersion match', () => {
		const rule = MigrationRule.fromPrimitives({
			id: validId,
			minRamGb: 8,
			minDiskGb: 256,
			isActive: true,
			approvedProcessors: [processorId],
			approvedOperatingSystems: [osVersionId]
		})

		const result = rule.evaluate({
			ramGb: 16,
			diskGb: 512,
			processorId,
			operatingSystemId: osVersionId
		})

		expect(result.isApto).toBe(true)
		expect(result.isRamOk).toBe(true)
		expect(result.isDiskOk).toBe(true)
		expect(result.isProcessorOk).toBe(true)
		expect(result.reasons).toHaveLength(0)
	})

	it('should evaluate a device as no apto when OperatingSystemVersion is not approved', () => {
		const rule = MigrationRule.fromPrimitives({
			id: validId,
			minRamGb: 8,
			minDiskGb: 256,
			isActive: true,
			approvedProcessors: [processorId],
			approvedOperatingSystems: [osVersionId]
		})

		const result = rule.evaluateDeviceCompatibility({
			ramGb: 16,
			diskGb: 512,
			processorId,
			operatingSystemId: 'win7-sp1'
		})

		expect(result.isApto).toBe(false)
		expect(result.reasons.length).toBeGreaterThan(0)
	})
})
