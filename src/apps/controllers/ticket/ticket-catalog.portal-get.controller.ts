import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { ADMIN_ROLE_ID } from '../../../Contexts/User/Role/domain/RoleOptions'
import { UserTypeEnum } from '../../../Contexts/User/user/domain/valueObject/UserType'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { EmployeeRepository } from '../../../Contexts/employee/Employee/domain/Repository/EmployeeRepository'
import type { TicketCatalogService } from '../../../Contexts/Ticket/Catalog/application/TicketCatalogService'

export class TicketCatalogPortalGetController implements Controller {
	private readonly ticketCatalogService: TicketCatalogService
	private readonly employeeRepository: EmployeeRepository

	constructor({
		ticketCatalogService,
		employeeRepository
	}: {
		ticketCatalogService: TicketCatalogService
		employeeRepository: EmployeeRepository
	}) {
		this.ticketCatalogService = ticketCatalogService
		this.employeeRepository = employeeRepository
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const user = req.user as JwtPayloadUser
			const employee = user.employeeId ? await this.employeeRepository.findById(user.employeeId) : null
			const data = await this.ticketCatalogService.getPortalCatalog({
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
