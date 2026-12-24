import { Op } from 'sequelize'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { type CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'
import { SoftwareProfileModel } from './SoftwareProfileSchema'
import { SoftwareProfileItemModel } from './SoftwareProfileItemSchema'
import { type SoftwareProfileDto, type SoftwareProfilePrimitives } from '../../domain/entity/SoftwareProfile.dto'
import { type SoftwareProfileRepository } from '../../domain/repository/SoftwareProfileRepository'

const PROFILE_INCLUDES = [
	{
		association: 'items',
		include: [
			{
				association: 'software',
				attributes: ['id', 'name', 'publisher', 'softwareType', 'approvalStatus']
			},
			{
				association: 'defaultLicense',
				attributes: ['id', 'contractCode', 'status']
			}
		]
	},
	{
		association: 'cargos',
		attributes: ['id', 'name'],
		through: { attributes: [] }
	},
	{
		association: 'categories',
		attributes: ['id', 'name'],
		through: { attributes: [] }
	}
]

export class SequelizeSoftwareProfileRepository
	extends SequelizeCriteriaConverter
	implements SoftwareProfileRepository, CacheInvalidator
{
	private readonly cacheKeyPrefix = 'softwareProfiles'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<SoftwareProfileDto>> {
		const options = this.convert(criteria)
		options.include = PROFILE_INCLUDES
		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`

		return this.cache.getCachedData<ResponseDB<SoftwareProfileDto>>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const { count, rows } = await SoftwareProfileModel.findAndCountAll({
					...options,
					distinct: true
				})
				return {
					total: count,
					data: rows.map(r => r.get({ plain: true })) as SoftwareProfileDto[]
				}
			}
		})
	}

	async findById(id: string): Promise<SoftwareProfileDto | null> {
		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`
		return this.cache.getCachedData<SoftwareProfileDto | null>({
			cacheKey,
			ttl: TimeTolive.LONG,
			fetchFunction: async () => {
				const row = await SoftwareProfileModel.findByPk(id, { include: PROFILE_INCLUDES })
				return row ? (row.get({ plain: true }) as SoftwareProfileDto) : null
			}
		})
	}

	async findByIds(ids: string[]): Promise<SoftwareProfileDto[]> {
		if (ids.length === 0) return []
		const rows = await SoftwareProfileModel.findAll({
			where: { id: { [Op.in]: ids } },
			include: PROFILE_INCLUDES
		})
		return rows.map(r => r.get({ plain: true })) as SoftwareProfileDto[]
	}

	async findByName(name: string): Promise<SoftwareProfileDto | null> {
		const row = await SoftwareProfileModel.findOne({
			where: { name: { [Op.iLike]: name.trim() } }
		})
		return row ? (row.get({ plain: true }) as SoftwareProfileDto) : null
	}

	async findApplicableForDevice({
		cargoId,
		categoryId
	}: {
		cargoId: string | null
		categoryId: string
	}): Promise<SoftwareProfileDto[]> {
		const rows = await SoftwareProfileModel.findAll({
			where: { isActive: true },
			include: PROFILE_INCLUDES
		})

		const profiles = rows.map(r => r.get({ plain: true })) as SoftwareProfileDto[]
		return profiles.filter(profile => {
			const cargoMatch =
				profile.isBaseDefault ||
				(Boolean(cargoId) && (profile.cargos ?? []).some(cargo => cargo.id === cargoId))
			if (!cargoMatch) return false

			const categoryFilter = profile.categories ?? []
			if (categoryFilter.length === 0) return true
			return categoryFilter.some(cat => cat.id === categoryId)
		})
	}

	async save(payload: SoftwareProfilePrimitives): Promise<void> {
		await sequelize.transaction(async transaction => {
			const existing = await SoftwareProfileModel.findByPk(payload.id, { transaction })

			if (!existing) {
				const created = await SoftwareProfileModel.create(
					{
						id: payload.id,
						name: payload.name,
						description: payload.description,
						isBaseDefault: payload.isBaseDefault,
						isActive: payload.isActive,
						version: 0
					},
					{ transaction }
				)
				await created.setCargos(payload.cargoIds, { transaction })
				await created.setCategories(payload.categoryIds, { transaction })
			} else {
				const expectedVersion = payload.version ?? existing.version ?? 0
				const [affected] = await SoftwareProfileModel.update(
					{
						name: payload.name,
						description: payload.description,
						isBaseDefault: payload.isBaseDefault,
						isActive: payload.isActive,
						version: expectedVersion + 1
					},
					{
						where: { id: payload.id, version: expectedVersion },
						transaction
					}
				)
				if (affected === 0) {
					throw new OptimisticConcurrencyError()
				}
				await existing.setCargos(payload.cargoIds, { transaction })
				await existing.setCategories(payload.categoryIds, { transaction })
				await SoftwareProfileItemModel.destroy({
					where: { profileId: payload.id },
					transaction
				})
			}

			if (payload.items.length > 0) {
				await SoftwareProfileItemModel.bulkCreate(payload.items, { transaction })
			}
		})

		await this.invalidate({ id: payload.id, key: payload.id })
	}

	async remove(id: string): Promise<void> {
		await SoftwareProfileModel.destroy({ where: { id } })
		await this.invalidate({ id, key: id })
	}

	async invalidate(params?: string | Record<string, string | number | null | undefined>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
	}
}
