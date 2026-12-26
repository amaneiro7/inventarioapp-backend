import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketCreationContextFinder } from '../../../Contexts/Ticket/Ticket/application/TicketCreationContextFinder'
import type { Controller } from '../controller'

interface TicketContextControllerDeps {
	ticketContextResolver: TicketContextResolver
	ticketCreationContextFinder: TicketCreationContextFinder
}

abstract class BaseTicketContextController implements Controller {
	protected readonly ticketContextResolver: TicketContextResolver
	protected readonly ticketCreationContextFinder: TicketCreationContextFinder

	constructor({ ticketContextResolver, ticketCreationContextFinder }: TicketContextControllerDeps) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketCreationContextFinder = ticketCreationContextFinder
	}

	protected async resolveActor(req: Request) {
		return this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
	}

	abstract run(req: Request, res: Response, next: NextFunction): Promise<void>
}

export class TicketMyAssetsGetController extends BaseTicketContextController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketCreationContextFinder.getMyAssets(actor)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketLookupDevicesGetController extends BaseTicketContextController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const q = req.query as Record<string, string | undefined>
			const data = await this.ticketCreationContextFinder.lookupDevices(actor, {
				search: q.search,
				employeeId: q.employeeId,
				locationId: q.locationId
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketLookupEmployeesGetController extends BaseTicketContextController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const q = req.query as Record<string, string | undefined>
			const data = await this.ticketCreationContextFinder.lookupEmployees(actor, {
				search: q.search
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketLookupLocationsGetController extends BaseTicketContextController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const q = req.query as Record<string, string | undefined>
			const data = await this.ticketCreationContextFinder.lookupLocations(actor, {
				search: q.search
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
