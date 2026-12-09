import { Op, QueryTypes, type Model, type ModelStatic } from 'sequelize'
import { randomUUID } from 'node:crypto'
import { sequelize } from '../../../infrastructure/persistance/Sequelize/SequelizeConfig'
import { MonitoringUptimeRepository } from '../domain/repository/MonitoringUptumeRepository'
import { MonitoringStatuses } from '../domain/value-object/MonitoringStatus'
import { TimeTolive } from '../../CacheRepository'
import type { CacheService } from '../../CacheService'
import type {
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
}
