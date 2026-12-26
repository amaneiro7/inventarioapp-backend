import { UserTypeEnum } from '../../../User/user/domain/valueObject/UserType'
import { TicketVisibilityScopeEnum } from '../../domain/TicketEnums'
import type { TicketCatalogAreaTree } from '../domain/entity/TicketCatalog.dto'
import type { TicketCatalogRepository } from '../domain/repository/TicketCatalogRepository'

export class TicketPortalCatalogFinder {
	private readonly ticketCatalogRepository: TicketCatalogRepository

	constructor({ ticketCatalogRepository }: { ticketCatalogRepository: TicketCatalogRepository }) {
		this.ticketCatalogRepository = ticketCatalogRepository
	}

	async run({
		userType,
		unidadId = null,
		isAdmin = false
	}: {
		userType: UserTypeEnum | string
		unidadId?: string | null
		isAdmin?: boolean
	}): Promise<TicketCatalogAreaTree[]> {
		const tree = await this.ticketCatalogRepository.findCatalogTree({ includeInactive: false })
		const isInternalUser = userType === UserTypeEnum.STAFF || userType === UserTypeEnum.SYSTEM || isAdmin

		const result: TicketCatalogAreaTree[] = []
		for (const area of tree) {
			const categories = []
			for (const category of area.categories) {
				const templates = category.templates.filter(tpl => {
					if (isAdmin) return true
					if (tpl.visibilityScope === TicketVisibilityScopeEnum.ALL_USERS) {
						return true
					}
					if (tpl.visibilityScope === TicketVisibilityScopeEnum.INTERNAL_ONLY) {
						return isInternalUser
					}
					if (tpl.visibilityScope === TicketVisibilityScopeEnum.RESTRICTED_UNITS) {
						return Boolean(unidadId && tpl.allowedCreatorUnidadIds.includes(unidadId))
					}
					return false
				})
				if (templates.length > 0) {
					categories.push({ ...category, templates })
				}
			}
			if (categories.length > 0) {
				result.push({ ...area, categories })
			}
		}

		return result
	}
}
