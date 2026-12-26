import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { InvalidArgumentError } from '../../../Contexts/Shared/domain/errors/ApiError'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketAttachmentManager } from '../../../Contexts/Ticket/Ticket/application/TicketAttachmentManager'
import type { Controller } from '../controller'

export class TicketAttachmentUploadController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketAttachmentManager: TicketAttachmentManager

	constructor({
		ticketContextResolver,
		ticketAttachmentManager
	}: {
		ticketContextResolver: TicketContextResolver
		ticketAttachmentManager: TicketAttachmentManager
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketAttachmentManager = ticketAttachmentManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			if (!req.file) {
				throw new InvalidArgumentError('Debe adjuntar un archivo en el campo "file".')
			}
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const data = await this.ticketAttachmentManager.upload(actor, String(req.params.id), {
				buffer: req.file.buffer,
				originalName: req.file.originalname,
				commentId: req.body?.commentId ?? null
			})
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketAttachmentDownloadController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketAttachmentManager: TicketAttachmentManager

	constructor({
		ticketContextResolver,
		ticketAttachmentManager
	}: {
		ticketContextResolver: TicketContextResolver
		ticketAttachmentManager: TicketAttachmentManager
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketAttachmentManager = ticketAttachmentManager
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const { attachment, buffer } = await this.ticketAttachmentManager.download(
				actor,
				String(req.params.id),
				String(req.params.attachmentId)
			)
			const safeFilename = attachment.originalName.replace(/["\r\n]/g, '_')
			res.setHeader('Content-Type', attachment.mimeType)
			res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`)
			res.setHeader('X-Content-Type-Options', 'nosniff')
			res.status(httpStatus[200].statusCode).send(buffer)
		} catch (error) {
			next(error)
		}
	}
}
