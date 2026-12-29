import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { ADMIN_ROLE_ID } from '../../../Contexts/User/Role/domain/RoleOptions'
import { UserTypeEnum } from '../../../Contexts/User/user/domain/valueObject/UserType'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { EmployeeRepository } from '../../../Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import type { TicketPortalCatalogFinder } from '../../../Contexts/Ticket/Catalog/application/TicketPortalCatalogFinder'

export class TicketCatalogPortalGetController implements Controller {
	private readonly ticketPortalCatalogFinder: TicketPortalCatalogFinder
	private readonly employeeRepository: EmployeeRepository

	constructor({
		ticketPortalCatalogFinder,
		employeeRepository
	}: {
		ticketPortalCatalogFinder: TicketPortalCatalogFinder
		employeeRepository: EmployeeRepository
	}) {
		this.ticketPortalCatalogFinder = ticketPortalCatalogFinder
		this.employeeRepository = employeeRepository
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const employee = user.employeeId ? await this.employeeRepository.findById(user.employeeId) : null
			const data = await this.ticketPortalCatalogFinder.run({
				userType: user.userType ?? UserTypeEnum.STAFF,
				unidadId: employee?.unidadId ?? null,
				isAdmin: Number(user.roleId) === ADMIN_ROLE_ID
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
