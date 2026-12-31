import type { NextFunction, Request, Response } from 'express'
import { type Controller } from '../controller'
import { type JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import { type SoftwareTypeEnum } from '../../../Contexts/Software/Software/domain/entity/Software.dto'
import { type PendingSoftwareDevicesFinder } from '../../../Contexts/Software/SoftwareAssignment/application/PendingSoftwareDevicesFinder'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { container } from '../../di/container'
import { SoftwareDependencies } from '../../di/software/software.di'

function parseCsvList(value: unknown): string[] | undefined {
	if (value === undefined || value === null || value === '') return undefined
	const rawList = Array.isArray(value) ? value : [value]
	const items = rawList
		.flatMap(item => String(item).split(','))
		.map(item => item.trim())
		.filter(Boolean)
	return items.length > 0 ? [...new Set(items)] : undefined
}

export class PendingSoftwareDevicesGetController implements Controller {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const finder: PendingSoftwareDevicesFinder = container.resolve(SoftwareDependencies.PendingDevicesFinder)
			const { softwareId, softwareType, categoryIds, statusIds, locationId, search, page, pageSize } = req.query

			const result = await finder.run({
				softwareId: typeof softwareId === 'string' && softwareId.trim() ? softwareId.trim() : null,
				softwareType:
					typeof softwareType === 'string' && softwareType.trim()
						? (softwareType.trim() as SoftwareTypeEnum)
						: undefined,
				categoryIds: parseCsvList(categoryIds),
				statusIds: parseCsvList(statusIds),
				locationId: typeof locationId === 'string' && locationId.trim() ? locationId.trim() : null,
				search: typeof search === 'string' ? search : null,
				page: page !== undefined ? Number(page) : undefined,
				pageSize: pageSize !== undefined ? Number(pageSize) : undefined,
				user: req.user as JwtPayloadUser
			})

			res.status(httpStatus[200].statusCode).json(result)
		} catch (error) {
			next(error)
		}
	}
}
