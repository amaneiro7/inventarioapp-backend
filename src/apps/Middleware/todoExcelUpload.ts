import * as path from 'node:path'
import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { InvalidArgumentError } from '../../Contexts/Shared/domain/errors/ApiError'

const MAX_TODO_EXCEL_SIZE_BYTES = 10 * 1024 * 1024
const ALLOWED_EXCEL_MIMES = new Set([
	'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
	'application/octet-stream'
])

const upload = multer({
	storage: multer.memoryStorage(),
	limits: {
		fileSize: MAX_TODO_EXCEL_SIZE_BYTES,
		files: 1
	},
	fileFilter: (_req, file, callback) => {
		const isXlsxExt = path.extname(file.originalname).toLowerCase() === '.xlsx'
		const isAllowedMime = ALLOWED_EXCEL_MIMES.has(file.mimetype)
		if (!isXlsxExt || !isAllowedMime) {
			callback(new InvalidArgumentError('Solo se permiten archivos Excel (.xlsx).'))
			return
		}
		callback(null, true)
	}
})

/**
 * @description Optional multipart Excel upload middleware for bulk To-Do creation.
 * If the request is `application/json`, it falls through smoothly without touching the body.
 */
export function todoExcelUpload(fieldName = 'file') {
	const handler = upload.single(fieldName)
	return (req: Request, res: Response, next: NextFunction): void => {
		const contentType = req.headers['content-type'] ?? ''
		if (!contentType.includes('multipart/form-data')) {
			next()
			return
		}

		handler(req, res, err => {
			if (!err) {
				next()
				return
			}
			if (err instanceof multer.MulterError) {
				if (err.code === 'LIMIT_FILE_SIZE') {
					next(new InvalidArgumentError('El archivo Excel excede el tamaño máximo permitido de 10 MB.'))
					return
				}
				next(new InvalidArgumentError(`Error al procesar el archivo Excel: ${err.message}`))
				return
			}
			next(err)
		})
	}
}
