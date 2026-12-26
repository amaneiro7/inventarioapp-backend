import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { InvalidArgumentError } from '../../../Contexts/Shared/domain/errors/ApiError'
import type { Request, Response, NextFunction } from 'express'
import type { Controller } from '../controller'
import type { DeviceImportPreviewer } from '../../../Contexts/Import/application/DeviceImportPreviewer'
import type { UpsertImportAliasInput } from '../../../Contexts/Import/domain/ImportAlias.dto'

function parseJsonArray<T>(raw: unknown, fieldName: string): T[] {
	if (raw === undefined || raw === null || raw === '') return []
	if (Array.isArray(raw)) return raw as T[]
	if (typeof raw === 'string') {
		try {
			const parsed = JSON.parse(raw)
			if (!Array.isArray(parsed)) {
				throw new InvalidArgumentError(`El campo "${fieldName}" debe ser un arreglo JSON.`)
			}
			return parsed as T[]
		} catch (error) {
			if (error instanceof InvalidArgumentError) throw error
			throw new InvalidArgumentError(`El campo "${fieldName}" no contiene un JSON válido.`)
		}
	}
	throw new InvalidArgumentError(`Formato inválido para el campo "${fieldName}".`)
}

export class ImportDevicesPreviewController implements Controller {
	private readonly deviceImportPreviewer: DeviceImportPreviewer

	constructor({ deviceImportPreviewer }: { deviceImportPreviewer: DeviceImportPreviewer }) {
		this.deviceImportPreviewer = deviceImportPreviewer
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			if (!req.file?.buffer) {
				throw new InvalidArgumentError('Debe adjuntar el archivo Excel (.xlsx) en el campo "file".')
			}

			const inlineAliases = parseJsonArray<UpsertImportAliasInput>(req.body?.inlineAliases, 'inlineAliases')
			const defaultHardDriveTypeId =
				typeof req.body?.defaultHardDriveTypeId === 'string' && req.body.defaultHardDriveTypeId.trim()
					? req.body.defaultHardDriveTypeId.trim()
					: null

			const result = await this.deviceImportPreviewer.run({
				fileBuffer: req.file.buffer,
				inlineAliases,
				defaultHardDriveTypeId
			})

			res.status(httpStatus[200].statusCode).json(result)
		} catch (error) {
			next(error)
		}
	}
}
