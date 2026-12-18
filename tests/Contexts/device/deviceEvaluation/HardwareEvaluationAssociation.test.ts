import { type IncludeOptions, Op } from 'sequelize'
import { HardwareEvaluationAssociation } from '../../../../src/Contexts/Device/features/deviceEvaluation/infra/sequelize/HardwareEvaluationAssociation'
import { MigrationRule } from '../../../../src/Contexts/Device/features/deviceEvaluation/domain/entity/MigrationRule'
import { MigrationRuleId } from '../../../../src/Contexts/Device/features/deviceEvaluation/domain/valueObject/MigrationRuleId'
import { type MigrationRuleDto } from '../../../../src/Contexts/Device/features/deviceEvaluation/domain/entity/MigrationRule.dto'
import { Criteria } from '../../../../src/Contexts/Shared/domain/criteria/Criteria'

describe('HardwareEvaluationAssociation', () => {
	const buildRule = () =>
		MigrationRule.fromPrimitives({
			id: MigrationRuleId.random().value,
			minRamGb: 8,
			minDiskGb: 256,
			isActive: true,
			approvedProcessors: [{ id: MigrationRuleId.random().value, name: 'Intel Core i5' }],
			approvedOperatingSystems: [{ id: 'win10', name: 'Windows 10' }]
		} as unknown as MigrationRuleDto)

	it('should configure modelLaptop include with modelLaptop alias and parameterize ipAddress filter', () => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)
		const rawIp = "10.10.10' OR '1'='1"
		const result = HardwareEvaluationAssociation.convertFilter({
			criteria,
			rule: buildRule(),
			options: {
				where: {
					ipAddress: {
						[Op.iLike]: rawIp
					}
				}
			}
		})

		const includes = result.include as IncludeOptions[]
		const modelInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'model')
		const modelChildren = (modelInclude?.include ?? []) as IncludeOptions[]
		expect(modelChildren.some(inc => typeof inc === 'object' && inc.association === 'modelLaptop')).toBe(true)

		const computerInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'computer')
		const computerWhere = computerInclude?.where as Record<symbol, unknown[]>
		const andConditions = computerWhere[Op.and]
		expect(andConditions).toHaveLength(1)

		const whereCondition = andConditions[0] as {
			attribute: { type: string; val: { col: string } }
			logic: Record<symbol, string>
		}
		expect(whereCondition.attribute.type).toBe('TEXT')
		expect(whereCondition.attribute.val.col).toBe('computer.ip_address')
		expect(whereCondition.logic[Op.iLike]).toBe(`%${rawIp}%`)
	})
})
