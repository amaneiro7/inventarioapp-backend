import type { JwtPayloadUser } from '../../Auth/domain/service/GenerateToken'
import type { DeviceCreator } from '../../Device/Device/application/DeviceCreator'
import type { DeviceUpdater } from '../../Device/Device/application/DeviceUpdater'
import type { UpsertImportAliasInput } from '../domain/ImportAlias.dto'
import type {
	DeviceImportAppliedItem,
	DeviceImportApplyFailure,
	DeviceImportApplyResult,
	DeviceImportPendingReviewItem
} from '../domain/DeviceImportTypes'
import type { DeviceImportPreviewer } from './DeviceImportPreviewer'
import type { ImportAliasManager } from './ImportAliasManager'

export class DeviceImportApplier {
	private readonly previewer: DeviceImportPreviewer
	private readonly importAliasManager: ImportAliasManager
	private readonly deviceCreator: DeviceCreator
	private readonly deviceUpdater: DeviceUpdater

	constructor({
		previewer,
		importAliasManager,
		deviceCreator,
		deviceUpdater
	}: {
		previewer: DeviceImportPreviewer
		importAliasManager: ImportAliasManager
		deviceCreator: DeviceCreator
		deviceUpdater: DeviceUpdater
	}) {
		this.previewer = previewer
		this.importAliasManager = importAliasManager
		this.deviceCreator = deviceCreator
		this.deviceUpdater = deviceUpdater
	}

	async run({
		fileBuffer,
		user,
		inlineAliases = [],
		persistInlineAliases = true,
		defaultHardDriveTypeId = null,
		rowNumbers
	}: {
		fileBuffer: Buffer
		user: JwtPayloadUser
		inlineAliases?: UpsertImportAliasInput[]
		persistInlineAliases?: boolean
		defaultHardDriveTypeId?: string | null
		rowNumbers?: number[]
	}): Promise<DeviceImportApplyResult> {
		let persistedAliasesCount = 0
		if (inlineAliases.length > 0 && persistInlineAliases) {
			const savedAliases = await this.importAliasManager.upsertMany(inlineAliases, user.sub)
			persistedAliasesCount = savedAliases.length
		}

		const preview = await this.previewer.run({
			fileBuffer,
			inlineAliases,
			defaultHardDriveTypeId
		})

		const allowedRows =
			Array.isArray(rowNumbers) && rowNumbers.length > 0 ? new Set<number>(rowNumbers.map(Number)) : null
		const targetItems = allowedRows ? preview.items.filter(item => allowedRows.has(item.rowNumber)) : preview.items

		let created = 0
		let updated = 0
		let skippedUnchanged = 0
		let skippedNeedsReview = 0
		const applied: DeviceImportAppliedItem[] = []
		const pendingReview: DeviceImportPendingReviewItem[] = []
		const failed: DeviceImportApplyFailure[] = []

		for (const item of targetItems) {
			if (item.action === 'UNCHANGED') {
				skippedUnchanged += 1
				continue
			}
			if (item.action === 'NEEDS_REVIEW') {
				skippedNeedsReview += 1
				pendingReview.push({
					rowNumber: item.rowNumber,
					serial: item.serial,
					computerName: item.computerName,
					ipAddress: item.ipAddress,
					ubicacion: item.ubicacion,
					reasons: item.reasons,
					warnings: item.warnings
				})
				continue
			}

			try {
				if (item.action === 'CREATE' && item.createPayload) {
					await this.deviceCreator.run({
						params: item.createPayload,
						user,
						suppressSecurityAlert: true
					})
					created += 1
					applied.push({
						rowNumber: item.rowNumber,
						action: 'CREATE',
						serial: item.serial,
						computerName: item.computerName,
						ipAddress: item.ipAddress,
						ubicacion: item.ubicacion,
						diffs: item.diffs,
						warnings: item.warnings
					})
				} else if (item.action === 'UPDATE' && item.existingDeviceId && item.updatePayload) {
					await this.deviceUpdater.run({
						id: item.existingDeviceId,
						params: item.updatePayload,
						user,
						suppressSecurityAlert: true
					})
					updated += 1
					applied.push({
						rowNumber: item.rowNumber,
						action: 'UPDATE',
						serial: item.serial,
						computerName: item.computerName,
						ipAddress: item.ipAddress,
						ubicacion: item.ubicacion,
						diffs: item.diffs,
						warnings: item.warnings
					})
				} else {
					skippedNeedsReview += 1
					pendingReview.push({
						rowNumber: item.rowNumber,
						serial: item.serial,
						computerName: item.computerName,
						ipAddress: item.ipAddress,
						ubicacion: item.ubicacion,
						reasons:
							item.reasons.length > 0
								? item.reasons
								: ['Falta el payload requerido para aplicar este registro.'],
						warnings: item.warnings
					})
				}
			} catch (error) {
				failed.push({
					rowNumber: item.rowNumber,
					action: item.action,
					serial: item.serial,
					computerName: item.computerName,
					error: error instanceof Error ? error.message : String(error)
				})
			}
		}

		return {
			sheetName: preview.sheetName,
			persistedAliasesCount,
			summary: {
				totalEvaluated: targetItems.length,
				created,
				updated,
				skippedUnchanged,
				skippedNeedsReview,
				failed: failed.length
			},
			applied,
			pendingReview,
			unresolvedDependencies: preview.unresolvedDependencies,
			failed,
			errorsSheet: preview.errorsSheet
		}
	}
}
