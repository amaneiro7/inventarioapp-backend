import { type Request } from 'express'
import { InvalidArgumentError } from '../../domain/errors/ApiError'
import { type FiltersPrimitives } from '../../domain/criteria/Filter'
import { Criteria } from '../../domain/criteria/Criteria'

export class CriteriaFromUrlConverter {
	public toCriteria(req: Request): Criteria {
		const { filters, orderBy, orderType, pageSize, pageNumber } = req.query

		if (filters !== undefined && !Array.isArray(filters)) {
			throw new InvalidArgumentError('filters must be an array')
		}

		const parsedPageSize = pageSize !== undefined && String(pageSize).trim() !== '' ? Number(pageSize) : undefined
		const parsedPageNumber =
			pageNumber !== undefined && String(pageNumber).trim() !== '' ? Number(pageNumber) : undefined

		return Criteria.fromPrimitives(
			filters ? (filters as unknown as FiltersPrimitives[]) : [],
			orderBy ? (orderBy as string) : undefined,
			orderType ? (orderType as string) : undefined,
			parsedPageSize,
			parsedPageNumber
		)
	}
}
