import { TicketActivityTypeEnum } from '../../domain/TicketEnums'
import type { TicketActorContext, TicketAttachmentDto } from '../domain/entity/Ticket.dto'
import { TicketAttachmentDoesNotExistError, TicketDoesNotExistError } from '../domain/errors/TicketErrors'
import type { TicketRepository } from '../domain/repository/TicketRepository'
import type { LocalTicketAttachmentStorageService } from '../infrastructure/LocalTicketAttachmentStorageService'
import { assertCanViewTicket } from './TicketScopeValidator'

export class TicketAttachmentManager {
	private readonly ticketRepository: TicketRepository
	private readonly ticketAttachmentStorageService: LocalTicketAttachmentStorageService

	constructor({
		ticketRepository,
		ticketAttachmentStorageService
	}: {
		ticketRepository: TicketRepository
		ticketAttachmentStorageService: LocalTicketAttachmentStorageService
	}) {
		this.ticketRepository = ticketRepository
		this.ticketAttachmentStorageService = ticketAttachmentStorageService
	}

	async upload(
		actor: TicketActorContext,
		ticketId: string,
		input: { buffer: Buffer; originalName: string; commentId?: string | null }
	): Promise<TicketAttachmentDto> {
		const detail = await this.ticketRepository.findDetailById(ticketId, { includeInternalComments: false })
		if (!detail) {
			throw new TicketDoesNotExistError(ticketId)
		}
		assertCanViewTicket(actor, detail, detail.approvals)

		const savedFile = await this.ticketAttachmentStorageService.saveAttachment({
			ticketId,
			buffer: input.buffer,
			originalName: input.originalName
		})

		try {
			return await this.ticketRepository.addAttachment(
				{
					ticketId,
					commentId: input.commentId ?? null,
					uploadedByUserId: actor.userId,
					originalName: savedFile.originalName,
					storedPath: savedFile.storedPath,
					mimeType: savedFile.mimeType,
					sizeBytes: savedFile.sizeBytes
				},
				{
					actorUserId: actor.userId,
					activityType: TicketActivityTypeEnum.ATTACHMENT_ADDED,
					description: `Archivo adjunto cargado: ${savedFile.originalName}`,
					metadata: { mimeType: savedFile.mimeType, sizeBytes: savedFile.sizeBytes }
				}
			)
		} catch (error) {
			await this.ticketAttachmentStorageService.deleteFile(savedFile.storedPath)
			throw error
		}
	}

	async download(
		actor: TicketActorContext,
		ticketId: string,
		attachmentId: string
	): Promise<{ attachment: TicketAttachmentDto; buffer: Buffer }> {
		const detail = await this.ticketRepository.findDetailById(ticketId, { includeInternalComments: false })
		if (!detail) {
			throw new TicketDoesNotExistError(ticketId)
		}
		assertCanViewTicket(actor, detail, detail.approvals)

		const attachment = await this.ticketRepository.findAttachmentById(ticketId, attachmentId)
		if (!attachment) {
			throw new TicketAttachmentDoesNotExistError(attachmentId)
		}

		const buffer = await this.ticketAttachmentStorageService.readAttachment(attachment.storedPath)
		return { attachment, buffer }
	}
}
