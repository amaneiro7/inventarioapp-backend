import { col, fn, Op, QueryTypes } from 'sequelize'
import { TimeTolive } from '../../../../Shared/domain/CacheRepository'
import { type CacheService } from '../../../../Shared/domain/CacheService'
import { sequelize } from '../../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { ShipmentModel } from './ShipmentSchema'
import { ShipmentDeviceModel } from '../../../ShipmentDevice/infrastructure/Sequelize/ShipmentDeviceSchema'
import { StatusEnum } from '../../domain/valueObject/ShipmentStatus'
import { type ShipmentDashboardRepository } from '../../domain/repository/ShipmentDashboardRepository'
import {
	type PendingShipmentItemDto,
	type ShipmentCountItem,
	type ShipmentDashboardDto,
	type ShipmentMonthlyCountDto,
	type ShipmentTopDestinationDto
} from '../../domain/entity/ShipmentDashboard.dto'

export class SequelizeShipmentDashboardRepository implements ShipmentDashboardRepository {
	private readonly cacheKey = 'shipments:dashboard'
	private readonly cache: CacheService

	constructor({ cache }: { cache: CacheService }) {
		this.cache = cache
	}

	async getDashboard(): Promise<ShipmentDashboardDto> {
		return this.cache.getCachedData<ShipmentDashboardDto>({
			cacheKey: this.cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const sixMonthsAgo = new Date()
				sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 5)
				sixMonthsAgo.setDate(1)
				sixMonthsAgo.setHours(0, 0, 0, 0)

				const [statusRows, reasonRows, totalDevicesShipped, topDestinationRows, monthlyRows, inTransitRows] =
					await Promise.all([
						ShipmentModel.findAll({
							attributes: ['status', [fn('COUNT', col('id')), 'count']],
							group: ['status'],
							raw: true
						}) as unknown as Promise<Array<{ status: string; count: string | number }>>,
						ShipmentModel.findAll({
							attributes: ['reason', [fn('COUNT', col('id')), 'count']],
							group: ['reason'],
							raw: true
						}) as unknown as Promise<Array<{ reason: string; count: string | number }>>,
						ShipmentDeviceModel.count(),
						ShipmentModel.findAll({
							attributes: ['destination', [fn('COUNT', col('Shipment.id')), 'count']],
							include: [{ association: 'destinationLocation', attributes: ['id', 'name'] }],
							group: ['destination', 'destinationLocation.id', 'destinationLocation.name'],
							order: [[fn('COUNT', col('Shipment.id')), 'DESC']],
							limit: 10,
							raw: true,
							nest: true
						}) as unknown as Promise<
							Array<{
								destination: string
								count: string | number
								destinationLocation: { id: string; name: string }
							}>
						>,
						sequelize.query<{ month: string; count: string | number }>(
							`
						SELECT
							TO_CHAR(shipment_date, 'YYYY-MM') AS month,
							COUNT(*)::integer AS count
						FROM shipments
						WHERE shipment_date >= :sixMonthsAgo
						GROUP BY TO_CHAR(shipment_date, 'YYYY-MM')
						ORDER BY month ASC
						`,
							{
								replacements: { sixMonthsAgo },
								type: QueryTypes.SELECT
							}
						),
						ShipmentModel.findAll({
							where: {
								status: { [Op.in]: [StatusEnum.PENDING, StatusEnum.IN_TRANSIT] }
							},
							include: [{ association: 'destinationLocation', attributes: ['id', 'name'] }],
							order: [['shipmentDate', 'ASC']],
							limit: 10
						})
					])

				const shipmentsByStatus: ShipmentCountItem[] = statusRows.map(r => ({
					key: r.status,
					count: Number(r.count)
				}))
				const shipmentsByReason: ShipmentCountItem[] = reasonRows.map(r => ({
					key: r.reason,
					count: Number(r.count)
				}))

				const countByKey = (list: ShipmentCountItem[], key: string): number =>
					list.find(item => item.key === key)?.count ?? 0
				const sumCounts = (list: ShipmentCountItem[]): number => list.reduce((acc, item) => acc + item.count, 0)

				const topDestinations: ShipmentTopDestinationDto[] = topDestinationRows.map(row => ({
					siteId: row.destination,
					siteName: row.destinationLocation?.name ?? '',
					count: Number(row.count)
				}))

				const monthlyShipments: ShipmentMonthlyCountDto[] = monthlyRows.map(row => ({
					month: row.month,
					count: Number(row.count)
				}))

				const inTransitList: PendingShipmentItemDto[] = inTransitRows.map(row => {
					const plain = row.get({ plain: true }) as unknown as {
						id: string
						shipmentCode: string
						status: string
						reason: string
						shipmentDate: Date
						trackingNumber: string | null
						destinationLocation?: { name: string }
					}
					return {
						id: plain.id,
						shipmentCode: plain.shipmentCode,
						status: plain.status,
						reason: plain.reason,
						shipmentDate: plain.shipmentDate,
						destinationSiteName: plain.destinationLocation?.name ?? '',
						trackingNumber: plain.trackingNumber
					}
				})

				return {
					totals: {
						totalShipments: sumCounts(shipmentsByStatus),
						pendingShipments: countByKey(shipmentsByStatus, StatusEnum.PENDING),
						inTransitShipments: countByKey(shipmentsByStatus, StatusEnum.IN_TRANSIT),
						deliveredShipments: countByKey(shipmentsByStatus, StatusEnum.DELIVERED),
						cancelledShipments: countByKey(shipmentsByStatus, StatusEnum.CANCELLED),
						totalDevicesShipped
					},
					shipmentsByStatus,
					shipmentsByReason,
					topDestinations,
					monthlyShipments,
					inTransitList
				}
			}
		})
	}
}
