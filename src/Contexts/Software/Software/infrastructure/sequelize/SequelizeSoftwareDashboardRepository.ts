import { col, fn, Op } from 'sequelize'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { SoftwareModel } from './SoftwareSchema'
import { SoftwareLicenseModel } from '../../../SoftwareLicense/infrastructure/sequelize/SoftwareLicenseSchema'
import { SoftwareAssignmentModel } from '../../../SoftwareAssignment/infrastructure/sequelize/SoftwareAssignmentSchema'
import { SoftwareLicenseStatusEnum } from '../../../SoftwareLicense/domain/entity/SoftwareLicense.dto'
import { SoftwareAssignmentStatusEnum } from '../../../SoftwareAssignment/domain/entity/SoftwareAssignment.dto'
import { type SoftwareDashboardRepository } from '../../domain/repository/SoftwareDashboardRepository'
import {
	type ExpiringSoftwareLicenseDto,
	type SoftwareDashboardDto,
	type SoftwareLicenseStatusCount,
	type TopAssignedSoftwareDto
} from '../../domain/entity/SoftwareDashboard.dto'

export class SequelizeSoftwareDashboardRepository implements SoftwareDashboardRepository {
	private readonly cacheKey = 'software:dashboard'
	private readonly cache: CacheService

	constructor({ cache }: { cache: CacheService }) {
		this.cache = cache
	}

	async getDashboard(): Promise<SoftwareDashboardDto> {
		return this.cache.getCachedData<SoftwareDashboardDto>({
			cacheKey: this.cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const today = new Date()
				const in30Days = new Date(today)
				in30Days.setDate(in30Days.getDate() + 30)

				const todayStr = today.toISOString().slice(0, 10)
				const in30DaysStr = in30Days.toISOString().slice(0, 10)

				const [
					totalSoftware,
					activeSoftware,
					totalLicenses,
					activeLicenses,
					expiredLicenses,
					expiringSoon30Days,
					activeAssignments,
					totalSeatsRaw,
					usedSeats,
					statusRows,
					expiringRows,
					topAssignedRows
				] = await Promise.all([
					SoftwareModel.count(),
					SoftwareModel.count({ where: { isActive: true } }),
					SoftwareLicenseModel.count(),
					SoftwareLicenseModel.count({ where: { status: SoftwareLicenseStatusEnum.ACTIVE } }),
					SoftwareLicenseModel.count({
						where: {
							[Op.or]: [
								{ status: SoftwareLicenseStatusEnum.EXPIRED },
								{ expirationDate: { [Op.lt]: todayStr } }
							]
						}
					}),
					SoftwareLicenseModel.count({
						where: {
							status: SoftwareLicenseStatusEnum.ACTIVE,
							expirationDate: { [Op.between]: [todayStr, in30DaysStr] }
						}
					}),
					SoftwareAssignmentModel.count({ where: { status: SoftwareAssignmentStatusEnum.ACTIVE } }),
					SoftwareLicenseModel.sum('totalSeats', {
						where: { status: SoftwareLicenseStatusEnum.ACTIVE }
					}),
					SoftwareAssignmentModel.count({
						where: {
							status: SoftwareAssignmentStatusEnum.ACTIVE,
							softwareLicenseId: { [Op.ne]: null }
						}
					}),
					SoftwareLicenseModel.findAll({
						attributes: ['status', [fn('COUNT', col('id')), 'count']],
						group: ['status'],
						raw: true
					}) as unknown as Promise<Array<{ status: string; count: string | number }>>,
					SoftwareLicenseModel.findAll({
						where: {
							status: SoftwareLicenseStatusEnum.ACTIVE,
							expirationDate: { [Op.between]: [todayStr, in30DaysStr] }
						},
						include: [{ association: 'software', attributes: ['id', 'name'] }],
						order: [['expirationDate', 'ASC']],
						limit: 10
					}),
					SoftwareAssignmentModel.findAll({
						where: { status: SoftwareAssignmentStatusEnum.ACTIVE },
						attributes: ['softwareId', [fn('COUNT', col('SoftwareAssignment.id')), 'activeAssignments']],
						include: [{ association: 'software', attributes: ['id', 'name', 'publisher'] }],
						group: ['softwareId', 'software.id', 'software.name', 'software.publisher'],
						order: [[fn('COUNT', col('SoftwareAssignment.id')), 'DESC']],
						limit: 10,
						raw: true,
						nest: true
					}) as unknown as Promise<
						Array<{
							softwareId: string
							activeAssignments: string | number
							software: { id: string; name: string; publisher: string }
						}>
					>
				])

				const expiringIds = expiringRows.map(row => row.id)
				const usedByLicenseMap = new Map<string, number>()

				if (expiringIds.length > 0) {
					const usageRows = (await SoftwareAssignmentModel.findAll({
						where: {
							status: SoftwareAssignmentStatusEnum.ACTIVE,
							softwareLicenseId: { [Op.in]: expiringIds }
						},
						attributes: ['softwareLicenseId', [fn('COUNT', col('id')), 'usedCount']],
						group: ['softwareLicenseId'],
						raw: true
					})) as unknown as Array<{ softwareLicenseId: string; usedCount: string | number }>

					for (const usage of usageRows) {
						usedByLicenseMap.set(usage.softwareLicenseId, Number(usage.usedCount))
					}
				}

				const totalSeats = Number(totalSeatsRaw ?? 0)
				const licensesByStatus: SoftwareLicenseStatusCount[] = statusRows.map(row => ({
					status: row.status,
					count: Number(row.count)
				}))

				const expiringLicenses: ExpiringSoftwareLicenseDto[] = expiringRows.map(row => ({
					id: row.id,
					softwareId: row.softwareId,
					softwareName: row.software?.name ?? '',
					contractCode: row.contractCode,
					expirationDate: row.expirationDate ?? '',
					totalSeats: row.totalSeats,
					usedSeats: usedByLicenseMap.get(row.id) ?? 0
				}))

				const topAssignedSoftware: TopAssignedSoftwareDto[] = topAssignedRows.map(row => ({
					softwareId: row.softwareId,
					softwareName: row.software?.name ?? '',
					publisher: row.software?.publisher ?? '',
					activeAssignments: Number(row.activeAssignments)
				}))

				return {
					totals: {
						totalSoftware,
						activeSoftware,
						totalLicenses,
						activeLicenses,
						expiredLicenses,
						expiringSoon30Days,
						activeAssignments,
						totalSeats,
						usedSeats,
						availableSeats: Math.max(0, totalSeats - usedSeats)
					},
					licensesByStatus,
					expiringLicenses,
					topAssignedSoftware
				}
			}
		})
	}
}
