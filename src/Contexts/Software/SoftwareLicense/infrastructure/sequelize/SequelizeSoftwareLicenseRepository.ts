import { type Transaction } from 'sequelize'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { SequelizeCriteriaConverter } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeCriteriaConverter'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { GenericCacheInvalidator } from '../../../../Shared/infrastructure/cache/GenericCacheInvalidator'
import { OptimisticConcurrencyError } from '../../../../Shared/domain/errors/OptimisticConcurrencyError'
import { SoftwareLicenseModel } from './SoftwareLicenseSchema'
import { type SoftwareLicenseDto, type SoftwareLicensePrimitives } from '../../domain/entity/SoftwareLicense.dto'
import { type SoftwareLicenseRepository } from '../../domain/repository/SoftwareLicenseRepository'
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { type CacheInvalidator } from '../../../../Shared/domain/repository/CacheInvalidator'
import { type Criteria } from '../../../../Shared/domain/criteria/Criteria'
import { type ResponseDB } from '../../../../Shared/domain/ResponseType'

export class SequelizeSoftwareLicenseRepository
	extends SequelizeCriteriaConverter
	implements SoftwareLicenseRepository, CacheInvalidator
{
	private readonly cacheKeyPrefix = 'softwareLicenses'
	private readonly cache: CacheService
	private readonly cacheInvalidator: GenericCacheInvalidator

	constructor({ cache }: { cache: CacheService }) {
		super()
		this.cache = cache
		this.cacheInvalidator = new GenericCacheInvalidator(cache, this.cacheKeyPrefix)
	}

	async searchAll(criteria: Criteria): Promise<ResponseDB<SoftwareLicenseDto>> {
		const sequelizeOptions = this.convert(criteria)
		sequelizeOptions.include = [
			{
				association: 'software',
				attributes: ['id', 'name', 'publisher', 'softwareType', 'licenseModel']
			}
		]

		const cacheKey = `${this.cacheKeyPrefix}:lists:${criteria.hash()}`
		return this.cache.getCachedData<ResponseDB<SoftwareLicenseDto>>({
			cacheKey,
			ttl: TimeTolive.MEDIUM,
			fetchFunction: async () => {
				const { count, rows } = await SoftwareLicenseModel.findAndCountAll(sequelizeOptions)
				return {
					total: count,
					data: rows.map(row => row.get({ plain: true })) as SoftwareLicenseDto[]
				}
			}
		})
	}

	async findById(id: string, transaction?: Transaction): Promise<SoftwareLicenseDto | null> {
		if (transaction) {
			const instance = await SoftwareLicenseModel.findByPk(id, {
				transaction,
				lock: transaction.LOCK.UPDATE
			})
			return instance ? (instance.get({ plain: true }) as SoftwareLicenseDto) : null
		}

		const cacheKey = `${this.cacheKeyPrefix}:id:${id}`
		return this.cache.getCachedData<SoftwareLicenseDto | null>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const instance = await SoftwareLicenseModel.findByPk(id, {
					include: [
						{
							association: 'software',
							attributes: ['id', 'name', 'publisher', 'approvalStatus', 'isActive']
						}
					]
				})
				return instance ? (instance.get({ plain: true }) as SoftwareLicenseDto) : null
			}
		})
	}

	async countActiveAssignments(licenseId: string, transaction?: Transaction): Promise<number> {
		if (!sequelize.models.SoftwareAssignment) return 0
		return await sequelize.models.SoftwareAssignment.count({
			where: {
				softwareLicenseId: licenseId,
				status: 'ACTIVE'
			},
			transaction
		})
	}

	async save(payload: SoftwareLicensePrimitives, transaction?: Transaction): Promise<void> {
		const existing = await SoftwareLicenseModel.findByPk(payload.id, { transaction })

		if (!existing) {
			await SoftwareLicenseModel.create({ ...payload, version: 0 }, { transaction })
		} else {
			const expectedVersion = payload.version ?? existing.version ?? 0
			const [affected] = await SoftwareLicenseModel.update(
				{ ...payload, version: expectedVersion + 1 },
				{ where: { id: payload.id, version: expectedVersion }, transaction }
			)
			if (affected === 0) {
				throw new OptimisticConcurrencyError()
			}
		}

		await this.invalidate({ id: payload.id, key: payload.id })
	}

	async remove(id: string): Promise<void> {
		await SoftwareLicenseModel.destroy({ where: { id } })
		await this.invalidate({ id, key: id })
	}

	async invalidate(params?: string | Record<string, string | number | null | undefined>): Promise<void> {
		await this.cacheInvalidator.invalidate(params)
	}
}
