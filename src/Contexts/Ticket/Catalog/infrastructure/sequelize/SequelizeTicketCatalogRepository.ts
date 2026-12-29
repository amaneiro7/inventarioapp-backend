import { ForeignKeyConstraintError, UniqueConstraintError, Op } from 'sequelize'
import { ApiError } from '../../../../Shared/domain/errors/ApiError'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import httpStatus from '../../../../Shared/infrastructure/utils/http-status'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import type { SequelizeModels } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeModels'
import { TicketCatalogRepository } from '../../domain/repository/TicketCatalogRepository'
import { TicketTemplate } from '../../domain/entity/TicketTemplate'
import { TicketAreaModel } from './TicketAreaSchema'
import { TicketCategoryModel } from './TicketCategorySchema'
import { TicketTemplateModel } from './TicketTemplateSchema'
import { TicketRoutingRuleModel } from './TicketRoutingRuleSchema'
import type {
	LocationGeoContext,
	TicketAreaDto,
	TicketCatalogAreaTree,
	TicketCategoryDto,
	TicketRoutingRuleDto,
	TicketTemplateDto,
	UpdateTicketAreaParams,
	UpdateTicketCategoryParams,
	UpdateTicketRoutingRuleParams,
	UpdateTicketTemplateParams
} from '../../domain/entity/TicketCatalog.dto'

function mapSequelizeConflict(error: unknown, duplicateMessage: string, fkMessage: string): never {
	if (error instanceof UniqueConstraintError) {
		throw new ApiError(httpStatus[409].statusCode, duplicateMessage)
	}
	if (error instanceof ForeignKeyConstraintError) {
		throw new ApiError(httpStatus[409].statusCode, fkMessage)
	}
	throw error
}

export class SequelizeTicketCatalogRepository extends TicketCatalogRepository {
	async findCatalogTree(options?: { includeInactive?: boolean }): Promise<TicketCatalogAreaTree[]> {
		const includeInactive = options?.includeInactive ?? false
		const activeWhere = includeInactive ? undefined : { isActive: true }

		const [areas, categories, templates] = await Promise.all([
			TicketAreaModel.findAll({
				where: activeWhere,
				order: [
					['sortOrder', 'ASC'],
					['name', 'ASC']
				]
			}),
			TicketCategoryModel.findAll({
				where: activeWhere,
				order: [
					['sortOrder', 'ASC'],
					['name', 'ASC']
				]
			}),
			TicketTemplateModel.findAll({
				where: activeWhere,
				order: [
					['sortOrder', 'ASC'],
					['name', 'ASC']
				]
			})
		])

		const templatesByCat = new Map<string, TicketTemplateDto[]>()
		for (const row of templates) {
			const tpl = row.get({ plain: true })
			const list = templatesByCat.get(tpl.categoryId) ?? []
			list.push(tpl)
			templatesByCat.set(tpl.categoryId, list)
		}

		const catsByArea = new Map<string, TicketCatalogAreaTree['categories']>()
		for (const row of categories) {
			const cat = row.get({ plain: true })
			const list = catsByArea.get(cat.areaId) ?? []
			list.push({
				...cat,
				templates: templatesByCat.get(cat.id) ?? []
			})
			catsByArea.set(cat.areaId, list)
		}

		return areas.map(row => {
			const area = row.get({ plain: true })
			return {
				...area,
				categories: catsByArea.get(area.id) ?? []
			}
		})
	}

	async findAreaById(id: string): Promise<TicketAreaDto | null> {
		const row = await TicketAreaModel.findByPk(id)
		return row ? row.get({ plain: true }) : null
	}

	async createArea(area: TicketAreaDto): Promise<TicketAreaDto> {
		try {
			const created = await TicketAreaModel.create(area)
			return created.get({ plain: true })
		} catch (error) {
			mapSequelizeConflict(
				error,
				`Ya existe un área de tickets con el nombre "${area.name}" o código "${area.code}".`,
				'Referencia inválida al crear el área.'
			)
		}
	}

	async updateArea(id: string, data: UpdateTicketAreaParams): Promise<TicketAreaDto> {
		const existing = await TicketAreaModel.findByPk(id)
		if (!existing) {
			throw new ApiError(httpStatus[404].statusCode, `El área de tickets <${id}> no existe.`)
		}
		const expectedVersion = data.version !== undefined ? Number(data.version) : existing.version
		if (expectedVersion !== existing.version) {
			throw new OptimisticConcurrencyError()
		}

		try {
			const { version: _ignored, ...updates } = data
			const [affected] = await TicketAreaModel.update(
				{ ...updates, version: expectedVersion + 1 },
				{ where: { id, version: expectedVersion } }
			)
			if (affected === 0) {
				throw new OptimisticConcurrencyError()
			}
			const refreshed = await TicketAreaModel.findByPk(id)
			return refreshed!.get({ plain: true })
		} catch (error) {
			mapSequelizeConflict(
				error,
				'Ya existe otra área con ese nombre o código.',
				'Referencia inválida al actualizar el área.'
			)
		}
	}

	async deleteArea(id: string): Promise<boolean> {
		try {
			const count = await TicketAreaModel.destroy({ where: { id } })
			return count > 0
		} catch (error) {
			mapSequelizeConflict(
				error,
				'Conflicto al eliminar el área.',
				'No se puede eliminar el área porque tiene categorías o tickets asociados.'
			)
		}
	}

	async findCategoryById(id: string): Promise<TicketCategoryDto | null> {
		const row = await TicketCategoryModel.findByPk(id)
		return row ? row.get({ plain: true }) : null
	}

	async createCategory(category: TicketCategoryDto): Promise<TicketCategoryDto> {
		try {
			const created = await TicketCategoryModel.create(category)
			return created.get({ plain: true })
		} catch (error) {
			mapSequelizeConflict(
				error,
				`Ya existe una categoría llamada "${category.name}" en esa área.`,
				'El área indicada no existe.'
			)
		}
	}

	async updateCategory(id: string, data: UpdateTicketCategoryParams): Promise<TicketCategoryDto> {
		const existing = await TicketCategoryModel.findByPk(id)
		if (!existing) {
			throw new ApiError(httpStatus[404].statusCode, `La categoría de tickets <${id}> no existe.`)
		}
		const expectedVersion = data.version !== undefined ? Number(data.version) : existing.version
		if (expectedVersion !== existing.version) {
			throw new OptimisticConcurrencyError()
		}

		try {
			const { version: _ignored, ...updates } = data
			const [affected] = await TicketCategoryModel.update(
				{ ...updates, version: expectedVersion + 1 },
				{ where: { id, version: expectedVersion } }
			)
			if (affected === 0) {
				throw new OptimisticConcurrencyError()
			}
			const refreshed = await TicketCategoryModel.findByPk(id)
			return refreshed!.get({ plain: true })
		} catch (error) {
			mapSequelizeConflict(
				error,
				'Ya existe otra categoría con ese nombre en el área indicada.',
				'El área indicada no existe.'
			)
		}
	}

	async deleteCategory(id: string): Promise<boolean> {
		try {
			const count = await TicketCategoryModel.destroy({ where: { id } })
			return count > 0
		} catch (error) {
			mapSequelizeConflict(
				error,
				'Conflicto al eliminar la categoría.',
				'No se puede eliminar la categoría porque tiene plantillas o tickets asociados.'
			)
		}
	}

	async findTemplateById(id: string): Promise<TicketTemplateDto | null> {
		const row = await TicketTemplateModel.findByPk(id)
		return row ? row.get({ plain: true }) : null
	}

	async createTemplate(template: TicketTemplateDto): Promise<TicketTemplateDto> {
		try {
			const created = await TicketTemplateModel.create(template)
			return created.get({ plain: true })
		} catch (error) {
			mapSequelizeConflict(
				error,
				`Ya existe una plantilla llamada "${template.name}" en esa categoría.`,
				'Una referencia (categoría, unidad o usuario aprobador) no existe.'
			)
		}
	}

	async updateTemplate(id: string, data: UpdateTicketTemplateParams): Promise<TicketTemplateDto> {
		const existing = await TicketTemplateModel.findByPk(id)
		if (!existing) {
			throw new ApiError(httpStatus[404].statusCode, `La plantilla de tickets <${id}> no existe.`)
		}
		const expectedVersion = data.version !== undefined ? Number(data.version) : existing.version
		if (expectedVersion !== existing.version) {
			throw new OptimisticConcurrencyError()
		}

		const plainExisting = existing.get({ plain: true })
		const merged = {
			...plainExisting,
			...data
		}
		TicketTemplate.validateBusinessRules({
			firstResponseMinutes: Number(merged.firstResponseMinutes),
			resolutionMinutes: Number(merged.resolutionMinutes),
			requiresApproval: Boolean(merged.requiresApproval),
			approverStrategy: (merged.approverStrategy as TicketTemplateDto['approverStrategy']) ?? null,
			approverUnidadId: merged.approverUnidadId ?? null,
			approverUserId: merged.approverUserId ?? null
		})

		try {
			const { version: _ignored, ...updates } = data
			const [affected] = await TicketTemplateModel.update(
				{ ...(updates as Partial<TicketTemplateDto>), version: expectedVersion + 1 },
				{ where: { id, version: expectedVersion } }
			)
			if (affected === 0) {
				throw new OptimisticConcurrencyError()
			}
			const refreshed = await TicketTemplateModel.findByPk(id)
			return refreshed!.get({ plain: true })
		} catch (error) {
			mapSequelizeConflict(
				error,
				'Ya existe otra plantilla con ese nombre en esa categoría.',
				'Una referencia (categoría, unidad o usuario aprobador) no existe.'
			)
		}
	}

	async deleteTemplate(id: string): Promise<boolean> {
		try {
			const count = await TicketTemplateModel.destroy({ where: { id } })
			return count > 0
		} catch (error) {
			mapSequelizeConflict(
				error,
				'Conflicto al eliminar la plantilla.',
				'No se puede eliminar la plantilla porque tiene tickets asociados; desactívala en su lugar.'
			)
		}
	}

	async listRoutingRules(options?: {
		areaId?: string
		categoryId?: string
		templateId?: string
		includeInactive?: boolean
	}): Promise<TicketRoutingRuleDto[]> {
		const where: Record<string, unknown> = {}
		if (!options?.includeInactive) {
			where.isActive = true
		}
		const orClauses: Array<Record<string, string>> = []
		if (options?.areaId) orClauses.push({ areaId: options.areaId })
		if (options?.categoryId) orClauses.push({ categoryId: options.categoryId })
		if (options?.templateId) orClauses.push({ templateId: options.templateId })
		if (orClauses.length === 1) {
			Object.assign(where, orClauses[0])
		} else if (orClauses.length > 1) {
			where[Op.or as unknown as string] = orClauses
		}

		const rows = await TicketRoutingRuleModel.findAll({
			where,
			order: [
				['priority', 'ASC'],
				['createdAt', 'ASC']
			]
		})
		return rows.map(row => row.get({ plain: true }))
	}

	async findRoutingRuleById(id: string): Promise<TicketRoutingRuleDto | null> {
		const row = await TicketRoutingRuleModel.findByPk(id)
		return row ? row.get({ plain: true }) : null
	}

	async createRoutingRule(rule: TicketRoutingRuleDto): Promise<TicketRoutingRuleDto> {
		try {
			const created = await TicketRoutingRuleModel.create(rule)
			return created.get({ plain: true })
		} catch (error) {
			mapSequelizeConflict(
				error,
				'Ya existe una regla de enrutamiento equivalente.',
				'Una referencia (área, plantilla, región o unidad destino) no existe.'
			)
		}
	}

	async updateRoutingRule(id: string, data: UpdateTicketRoutingRuleParams): Promise<TicketRoutingRuleDto> {
		const existing = await TicketRoutingRuleModel.findByPk(id)
		if (!existing) {
			throw new ApiError(httpStatus[404].statusCode, `La regla de enrutamiento <${id}> no existe.`)
		}
		try {
			await existing.update(data)
			return existing.get({ plain: true })
		} catch (error) {
			mapSequelizeConflict(
				error,
				'Conflicto al actualizar la regla de enrutamiento.',
				'Una referencia (área, plantilla, región o unidad destino) no existe.'
			)
		}
	}

	async deleteRoutingRule(id: string): Promise<boolean> {
		const count = await TicketRoutingRuleModel.destroy({ where: { id } })
		return count > 0
	}

	async findLocationGeoContext(locationId: string): Promise<LocationGeoContext | null> {
		const models = sequelize.models as SequelizeModels
		const row = await models.Location.findByPk(locationId, {
			attributes: ['id'],
			include: [
				{
					model: models.Site,
					as: 'site',
					attributes: ['id'],
					include: [
						{
							model: models.City,
							as: 'city',
							attributes: ['id'],
							include: [
								{
									model: models.State,
									as: 'state',
									attributes: ['id', 'regionId'],
									include: [
										{
											model: models.Region,
											as: 'region',
											attributes: ['id', 'administrativeRegionId']
										}
									]
								}
							]
						}
					]
				}
			]
		})

		if (!row) return null
		const plain = row.get({ plain: true }) as unknown as {
			id: string
			site?: {
				city?: {
					state?: {
						regionId?: string | null
						region?: { id?: string; administrativeRegionId?: string | null } | null
					} | null
				} | null
			} | null
		}

		const state = plain.site?.city?.state
		return {
			locationId: plain.id,
			regionId: state?.region?.id ?? state?.regionId ?? null,
			administrativeRegionId: state?.region?.administrativeRegionId ?? null
		}
	}
}
