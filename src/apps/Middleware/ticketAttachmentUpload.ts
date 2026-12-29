import * as path from 'node:path'
import type { NextFunction, Request, Response } from 'express'
import multer from 'multer'
import { InvalidArgumentError } from '../../Contexts/Shared/domain/errors/ApiError'
import { MAX_TICKET_ATTACHMENT_BYTES } from '../../Contexts/Ticket/Ticket/infrastructure/LocalTicketAttachmentStorageService'

const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.pdf'])
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])

const upload = multer({
	storage: multer.memoryStorage(),
	limits: {
		fileSize: MAX_TICKET_ATTACHMENT_BYTES,
		files: 1
	},
	fileFilter: (_req, file, callback) => {
		const ext = path.extname(file.originalname).toLowerCase()
		if (!ALLOWED_EXTENSIONS.has(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
			callback(
				new InvalidArgumentError('Solo se permiten archivos adjuntos JPG, PNG, WebP o PDF de hasta 10 MB.')
			)
			return
		}
		callback(null, true)
	}
})

/**
 * @description Express middleware handling single file upload in memory for Ticket attachments.
 */
export function ticketAttachmentUpload(fieldName = 'file') {
	const handler = upload.single(fieldName)
	return (req: Request, res: Response, next: NextFunction): void => {
		handler(req, res, err => {
			if (!err) {
				next()
				return
			}
			if (err instanceof multer.MulterError) {
				if (err.code === 'LIMIT_FILE_SIZE') {
					next(new InvalidArgumentError('El archivo adjunto excede el tamaño máximo permitido de 10 MB.'))
					return
				}
				next(new InvalidArgumentError(`Error al procesar el archivo adjunto: ${err.message}`))
				return
			}
			next(err)
		})
	}
}
