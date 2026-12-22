import { Op, QueryTypes, type Model, type ModelStatic } from 'sequelize'
import { randomUUID } from 'node:crypto'
import { sequelize } from '../../../infrastructure/persistance/Sequelize/SequelizeConfig'
import { MonitoringUptimeRepository } from '../domain/repository/MonitoringUptimeRepository'
import { MonitoringStatuses } from '../domain/value-object/MonitoringStatus'
import { TimeTolive } from '../../CacheRepository'
import type { CacheService } from '../../CacheService'
import type {
	ActiveOutageDto,
	GlobalUptimeDashboardDto,
	TopOutageTargetDto,
	UptimeCloseReason,
	UptimeIntervalDto,
	UptimeSummaryDto,
	UptimeTransition
} from '../domain/entity/MonitoringUptime.dto'

interface UptimeBaseConfig {
	model: ModelStatic<Model>
	uptimeTableName: string
	uptimeForeignKeyColumn: 'device_id' | 'location_id'
	uptimeModelField: 'deviceId' | 'locationId'
	monitoringTableName: 'device_monitorings' | 'location_monitorings'
	cacheKeyPrefix: string
	cache: CacheService
}

export abstract class SequelizeMonitoringUptimeBase extends MonitoringUptimeRepository {
	private readonly config: UptimeBaseConfig

	constructor(config: UptimeBaseConfig) {
		super()
		this.config = config
	}

	async recordTransitionsBatch(transitions: UptimeTransition[]): Promise<void> {
		if (transitions.length === 0) return

		const { uptimeTableName, uptimeForeignKeyColumn, uptimeModelField, model, cache, cacheKeyPrefix } = this.config
		const targetIds = Array.from(new Set(transitions.map(t => t.targetId)))
		const now = transitions[0].changedAt

		await sequelize.transaction(async transaction => {
			// 1. Cerrar todos los intervalos abiertos de los equipos/ubicaciones que transicionaron
			await sequelize.query(
				`
				UPDATE ${uptimeTableName}
				SET
					ended_at = :now,
					duration_seconds = GREATEST(0, EXTRACT(EPOCH FROM (:now - started_at)))::integer,
					close_reason = 'status_change'
				WHERE ${uptimeForeignKeyColumn} IN (:targetIds)
					AND ended_at IS NULL
				`,
				{
					replacements: { now, targetIds },
					transaction
				}
			)

			// 2. Abrir los nuevos intervalos con el estado actual
			const rowsToInsert = transitions.map(transition => ({
				id: randomUUID(),
				[uptimeModelField]: transition.targetId,
				status: transition.newStatus,
				startedAt: transition.changedAt,
				endedAt: null,
				durationSeconds: null,
				closeReason: null
			}))

			await model.bulkCreate(rowsToInsert, {
				transaction,
				ignoreDuplicates: true
			})
		})

		// Invalidar caché solo de los IDs que cambiaron de estado
		await Promise.all(targetIds.map(id => cache.removeCachedData({ cacheKey: `${cacheKeyPrefix}:uptime:${id}:*` })))
	}

	async closeAllOpen({ reason, endedAt = new Date() }: { reason: UptimeCloseReason; endedAt?: Date }): Promise<void> {
		const { uptimeTableName, cache, cacheKeyPrefix } = this.config

		await sequelize.query(
			`
			UPDATE ${uptimeTableName}
			SET
				ended_at = GREATEST(started_at, :endedAt),
				duration_seconds = GREATEST(0, EXTRACT(EPOCH FROM (GREATEST(started_at, :endedAt) - started_at)))::integer,
				close_reason = :reason
			WHERE ended_at IS NULL
			`,
			{ replacements: { endedAt, reason } }
		)

		await cache.removeCachedData({ cacheKey: `${cacheKeyPrefix}:uptime:*` })
	}

	async recoverStaleOpenIntervals(): Promise<void> {
		const { uptimeTableName, uptimeForeignKeyColumn, monitoringTableName, cache, cacheKeyPrefix } = this.config

		// Cierra intervalos huérfanos tras un reinicio abrupto usando el último last_scan conocido
		await sequelize.query(
			`
			UPDATE ${uptimeTableName} u
			SET
				ended_at = LEAST(NOW(), GREATEST(u.started_at, COALESCE(m.last_scan, u.started_at))),
				duration_seconds = GREATEST(
					0,
					EXTRACT(EPOCH FROM (LEAST(NOW(), GREATEST(u.started_at, COALESCE(m.last_scan, u.started_at))) - u.started_at))
				)::integer,
				close_reason = 'stale_recovery'
			FROM ${monitoringTableName} m
			WHERE u.${uptimeForeignKeyColumn} = m.${uptimeForeignKeyColumn}
				AND u.ended_at IS NULL
			`
		)

		await cache.removeCachedData({ cacheKey: `${cacheKeyPrefix}:uptime:*` })
	}

	async getUptimeSummary({
		targetId,
		from,
		to
	}: {
		targetId: string
		from: Date
		to: Date
	}): Promise<UptimeSummaryDto> {
		const { uptimeTableName, uptimeForeignKeyColumn, uptimeModelField, model, cache, cacheKeyPrefix } = this.config
		const cacheKey = `${cacheKeyPrefix}:uptime:${targetId}:${from.toISOString()}:${to.toISOString()}`

		return cache.getCachedData<UptimeSummaryDto>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const totals = await sequelize.query<{ status: MonitoringStatuses; total_seconds: string }>(
					`
					SELECT
						status,
						SUM(
							GREATEST(
								0,
								EXTRACT(EPOCH FROM (
									LEAST(COALESCE(ended_at, NOW()), :to) -
									GREATEST(started_at, :from)
								))
							)
						) AS total_seconds
					FROM ${uptimeTableName}
					WHERE ${uptimeForeignKeyColumn} = :targetId
						AND started_at < :to
						AND (ended_at IS NULL OR ended_at > :from)
					GROUP BY status
					`,
					{
						replacements: { targetId, from, to },
						type: QueryTypes.SELECT
					}
				)

				let totalOnlineSeconds = 0
				let totalOfflineSeconds = 0

				for (const row of totals) {
					const seconds = Math.round(Number(row.total_seconds) || 0)
					if (row.status === MonitoringStatuses.ONLINE) {
						totalOnlineSeconds += seconds
					} else if (row.status === MonitoringStatuses.OFFLINE) {
						totalOfflineSeconds += seconds
					}
				}

				const totalMonitoredSeconds = totalOnlineSeconds + totalOfflineSeconds
				const uptimePercentage =
					totalMonitoredSeconds > 0
						? Number(((totalOnlineSeconds / totalMonitoredSeconds) * 100).toFixed(2))
						: 0

				const outageModels = await model.findAll({
					where: {
						[uptimeModelField]: targetId,
						status: MonitoringStatuses.OFFLINE,
						startedAt: { [Op.lt]: to },
						[Op.or]: [{ endedAt: null }, { endedAt: { [Op.gt]: from } }]
					},
					order: [['startedAt', 'DESC']],
					limit: 100
				})

				const outages: UptimeIntervalDto[] = outageModels.map(row => {
					const plain = row.get({ plain: true }) as UptimeIntervalDto
					return {
						id: plain.id,
						status: plain.status,
						startedAt: plain.startedAt,
						endedAt: plain.endedAt,
						durationSeconds: plain.durationSeconds,
						closeReason: plain.closeReason
					}
				})

				return {
					targetId,
					from,
					to,
					uptimePercentage,
					totalOnlineSeconds,
					totalOfflineSeconds,
					totalMonitoredSeconds,
					outagesCount: outages.length,
					outages
				}
			}
		})
	}

	async getGlobalDashboard({ from, to }: { from: Date; to: Date }): Promise<GlobalUptimeDashboardDto> {
		const { uptimeTableName, uptimeForeignKeyColumn, cache, cacheKeyPrefix } = this.config
		const cacheKey = `${cacheKeyPrefix}:uptime-dashboard:${from.toISOString()}:${to.toISOString()}`

		return cache.getCachedData<GlobalUptimeDashboardDto>({
			cacheKey,
			ttl: TimeTolive.SHORT,
			fetchFunction: async () => {
				const [totalsRows, outageStatsRows, topTargetsRows, activeOutageRows] = await Promise.all([
					sequelize.query<{ status: MonitoringStatuses; total_seconds: string }>(
						`
						SELECT
							status,
							SUM(
								GREATEST(
									0,
									EXTRACT(EPOCH FROM (
										LEAST(COALESCE(ended_at, NOW()), :to) -
										GREATEST(started_at, :from)
									))
								)
							) AS total_seconds
						FROM ${uptimeTableName}
						WHERE started_at < :to
							AND (ended_at IS NULL OR ended_at > :from)
						GROUP BY status
						`,
						{ replacements: { from, to }, type: QueryTypes.SELECT }
					),
					sequelize.query<{ total_outages: string; avg_duration_seconds: string | null }>(
						`
						SELECT
							COUNT(*)::integer AS total_outages,
							AVG(duration_seconds) AS avg_duration_seconds
						FROM ${uptimeTableName}
						WHERE status = :offlineStatus
							AND started_at < :to
							AND (ended_at IS NULL OR ended_at > :from)
						`,
						{
							replacements: { offlineStatus: MonitoringStatuses.OFFLINE, from, to },
							type: QueryTypes.SELECT
						}
					),
					sequelize.query<{
						target_id: string
						outages_count: string
						offline_seconds: string
						online_seconds: string
					}>(
						`
						SELECT
							${uptimeForeignKeyColumn} AS target_id,
							COUNT(*) FILTER (WHERE status = :offlineStatus)::integer AS outages_count,
							SUM(
								CASE WHEN status = :offlineStatus THEN
									GREATEST(0, EXTRACT(EPOCH FROM (LEAST(COALESCE(ended_at, NOW()), :to) - GREATEST(started_at, :from))))
								ELSE 0 END
							) AS offline_seconds,
							SUM(
								CASE WHEN status = :onlineStatus THEN
									GREATEST(0, EXTRACT(EPOCH FROM (LEAST(COALESCE(ended_at, NOW()), :to) - GREATEST(started_at, :from))))
								ELSE 0 END
							) AS online_seconds
						FROM ${uptimeTableName}
						WHERE started_at < :to
							AND (ended_at IS NULL OR ended_at > :from)
						GROUP BY ${uptimeForeignKeyColumn}
						HAVING COUNT(*) FILTER (WHERE status = :offlineStatus) > 0
						ORDER BY outages_count DESC, offline_seconds DESC
						LIMIT 10
						`,
						{
							replacements: {
								offlineStatus: MonitoringStatuses.OFFLINE,
								onlineStatus: MonitoringStatuses.ONLINE,
								from,
								to
							},
							type: QueryTypes.SELECT
						}
					),
					sequelize.query<{ id: string; target_id: string; started_at: Date; duration_seconds: string }>(
						`
						SELECT
							id,
							${uptimeForeignKeyColumn} AS target_id,
							started_at,
							GREATEST(0, EXTRACT(EPOCH FROM (NOW() - started_at)))::integer AS duration_seconds
						FROM ${uptimeTableName}
						WHERE status = :offlineStatus
							AND ended_at IS NULL
						ORDER BY started_at ASC
						LIMIT 20
						`,
						{
							replacements: { offlineStatus: MonitoringStatuses.OFFLINE },
							type: QueryTypes.SELECT
						}
					)
				])

				let totalOnlineSeconds = 0
				let totalOfflineSeconds = 0
				for (const row of totalsRows) {
					const seconds = Math.round(Number(row.total_seconds) || 0)
					if (row.status === MonitoringStatuses.ONLINE) {
						totalOnlineSeconds += seconds
					} else if (row.status === MonitoringStatuses.OFFLINE) {
						totalOfflineSeconds += seconds
					}
				}

				const totalMonitoredSeconds = totalOnlineSeconds + totalOfflineSeconds
				const globalUptimePercentage =
					totalMonitoredSeconds > 0
						? Number(((totalOnlineSeconds / totalMonitoredSeconds) * 100).toFixed(2))
						: 0

				const totalOutages = Number(outageStatsRows[0]?.total_outages ?? 0)
				const avgOutageDurationSeconds = Math.round(Number(outageStatsRows[0]?.avg_duration_seconds ?? 0))

				const allTargetIds = Array.from(
					new Set([
						...topTargetsRows.map(row => row.target_id),
						...activeOutageRows.map(row => row.target_id)
					])
				)
				const targetLabels = await this.fetchTargetLabels(allTargetIds)

				const topTargetsWithMostOutages: TopOutageTargetDto[] = topTargetsRows.map(row => {
					const offlineSec = Math.round(Number(row.offline_seconds) || 0)
					const onlineSec = Math.round(Number(row.online_seconds) || 0)
					const monitoredSec = offlineSec + onlineSec
					return {
						targetId: row.target_id,
						targetLabel: targetLabels.get(row.target_id) ?? row.target_id,
						outagesCount: Number(row.outages_count) || 0,
						totalOfflineSeconds: offlineSec,
						totalMonitoredSeconds: monitoredSec,
						uptimePercentage: monitoredSec > 0 ? Number(((onlineSec / monitoredSec) * 100).toFixed(2)) : 0
					}
				})

				const activeOutages: ActiveOutageDto[] = activeOutageRows.map(row => ({
					id: row.id,
					targetId: row.target_id,
					targetLabel: targetLabels.get(row.target_id) ?? row.target_id,
					startedAt: row.started_at,
					durationSeconds: Number(row.duration_seconds) || 0
				}))

				return {
					from,
					to,
					globalUptimePercentage,
					totalOnlineSeconds,
					totalOfflineSeconds,
					totalMonitoredSeconds,
					totalOutages,
					currentlyOfflineCount: activeOutages.length,
					avgOutageDurationSeconds,
					topTargetsWithMostOutages,
					activeOutages
				}
			}
		})
	}

	private async fetchTargetLabels(targetIds: string[]): Promise<Map<string, string>> {
		const map = new Map<string, string>()
		if (targetIds.length === 0) return map

		const sql =
			this.config.uptimeForeignKeyColumn === 'location_id'
				? `
					SELECT id AS target_id, name AS target_label
					FROM locations
					WHERE id IN (:targetIds)
				`
				: `
					SELECT
						d.id AS target_id,
						COALESCE(dc.computer_name, d.serial, d.activo, d.id::text) AS target_label
					FROM devices d
					LEFT JOIN device_computers dc ON dc.device_id = d.id
					WHERE d.id IN (:targetIds)
				`

		const rows = await sequelize.query<{ target_id: string; target_label: string }>(sql, {
			replacements: { targetIds },
			type: QueryTypes.SELECT
		})

		for (const row of rows) {
			if (row.target_label) {
				map.set(row.target_id, row.target_label)
			}
		}

		return map
	}
}
