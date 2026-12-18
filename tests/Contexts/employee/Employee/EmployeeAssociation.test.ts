import { randomUUID } from 'node:crypto'
import { type IncludeOptions, Op } from 'sequelize'
import { EmployeeAssociation } from '../../../../src/Contexts/employee/Employee/infrastructure/sequelize/EmployeeAssociation'
import { Criteria } from '../../../../src/Contexts/Shared/domain/criteria/Criteria'
import { InvalidArgumentError } from '../../../../src/Contexts/Shared/domain/errors/ApiError'

describe('EmployeeAssociation', () => {
	it('should validate unidadId as UUID and escape it in recursive CTE', () => {
		const criteria = Criteria.fromPrimitives([], undefined, undefined, 10, 1)

		expect(() =>
			EmployeeAssociation.convertFilter(criteria, {
				where: {
					unidadId: {
						[Op.eq]: "invalid' OR 1=1--"
					}
				}
			})
		).toThrow(InvalidArgumentError)

		const validUnidadId = randomUUID()
		const result = EmployeeAssociation.convertFilter(criteria, {
			where: {
				unidadId: {
					[Op.eq]: validUnidadId
				}
			}
		})

		const includes = result.include as IncludeOptions[]
		const unidadInclude = includes.find(inc => typeof inc === 'object' && inc.association === 'unidad')
		expect(unidadInclude?.required).toBe(true)

		const unidadWhere = unidadInclude?.where as { id: Record<symbol, { val: string }> }
		expect(unidadWhere.id[Op.in].val).toContain(validUnidadId)
	})
})
