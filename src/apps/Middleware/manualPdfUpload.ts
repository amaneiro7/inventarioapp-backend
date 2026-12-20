import * as path from 'node:path'
import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { InvalidArgumentError } from '../../Contexts/Shared/domain/errors/ApiError'

const MAX_MANUAL_PDF_SIZE_BYTES = 15 * 1024 * 1024

const upload = multer({
	storage: multer.memoryStorage(),
	limits: {
		fileSize: MAX_MANUAL_PDF_SIZE_BYTES,
		files: 1
	},
	fileFilter: (_req, file, callback) => {
		const isPdfMime = file.mimetype === 'application/pdf'
		const isPdfExt = path.extname(file.originalname).toLowerCase() === '.pdf'
		if (!isPdfMime || !isPdfExt) {
			callback(new InvalidArgumentError('Solo se permiten archivos en formato PDF (.pdf).'))
			return
		}
		callback(null, true)
	}
})

/**
 * @description Express middleware handling single optional/required `file` PDF upload in memory for Manuals.
 */
export function manualPdfUpload(fieldName = 'file') {
	const handler = upload.single(fieldName)
	return (req: Request, res: Response, next: NextFunction): void => {
		handler(req, res, err => {
			if (!err) {
				next()
				return
			}
			if (err instanceof multer.MulterError) {
				if (err.code === 'LIMIT_FILE_SIZE') {
					next(new InvalidArgumentError('El archivo PDF excede el tamaño máximo permitido de 15 MB.'))
					return
				}
				next(new InvalidArgumentError(`Error al procesar el archivo PDF: ${err.message}`))
				return
			}
			next(err)
		})
	}
}
