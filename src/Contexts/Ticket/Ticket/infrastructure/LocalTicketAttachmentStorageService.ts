import { randomUUID } from 'node:crypto'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { config } from '../../../Shared/infrastructure/config'

export const MAX_TICKET_ATTACHMENT_BYTES = 10 * 1024 * 1024

interface AllowedFileFormat {
	ext: string
	mimeType: string
	matchesMagic: (buffer: Buffer) => boolean
}

const ALLOWED_FORMATS: AllowedFileFormat[] = [
	{
		ext: 'pdf',
		mimeType: 'application/pdf',
		matchesMagic: buf => buf.subarray(0, 5).toString('ascii') === '%PDF-'
	},
	{
		ext: 'jpg',
		mimeType: 'image/jpeg',
		matchesMagic: buf => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
	},
	{
		ext: 'png',
		mimeType: 'image/png',
		matchesMagic: buf =>
			buf.length >= 8 &&
			buf[0] === 0x89 &&
			buf[1] === 0x50 &&
			buf[2] === 0x4e &&
			buf[3] === 0x47 &&
			buf[4] === 0x0d &&
			buf[5] === 0x0a &&
			buf[6] === 0x1a &&
			buf[7] === 0x0a
	},
	{
		ext: 'webp',
		mimeType: 'image/webp',
		matchesMagic: buf =>
			buf.length >= 12 &&
			buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
			buf.subarray(8, 12).toString('ascii') === 'WEBP'
	}
]

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export interface SavedTicketAttachmentMetadata {
	storedPath: string
	originalName: string
	mimeType: string
	sizeBytes: number
}

/**
 * @description Manages safe local filesystem storage for Ticket attachments under `UPLOAD_DIR/tickets/<ticketId>/`.
 */
export class LocalTicketAttachmentStorageService {
	private readonly baseDir: string

	constructor(baseDir: string = config.uploadDir) {
		this.baseDir = path.resolve(process.cwd(), baseDir)
	}

	async saveAttachment({
		ticketId,
		buffer,
		originalName
	}: {
		ticketId: string
		buffer: Buffer
		originalName: string
	}): Promise<SavedTicketAttachmentMetadata> {
		if (!UUID_REGEX.test(ticketId)) {
			throw new InvalidArgumentError('Identificador de ticket inválido para almacenar el adjunto.')
		}

		const format = this.validateAndDetectFormat(buffer)
		const sanitizedOriginal = path.basename(originalName || `adjunto.${format.ext}`).slice(0, 255)
		const relativePath = path.posix.join('tickets', ticketId, `${randomUUID()}.${format.ext}`)
		const absolutePath = this.resolveSafePath(relativePath)

		await fs.mkdir(path.dirname(absolutePath), { recursive: true })
		await fs.writeFile(absolutePath, buffer)

		return {
			storedPath: relativePath,
			originalName: sanitizedOriginal,
			mimeType: format.mimeType,
			sizeBytes: buffer.byteLength
		}
	}

	resolveSafePath(relativePath: string): string {
		if (!relativePath || path.isAbsolute(relativePath) || relativePath.includes('\0')) {
			throw new InvalidArgumentError('Ruta de archivo adjunto inválida.')
		}
		const normalized = path.normalize(relativePath)
		const resolved = path.resolve(this.baseDir, normalized)
		const ticketsBase = path.resolve(this.baseDir, 'tickets')
		const baseWithSep = ticketsBase.endsWith(path.sep) ? ticketsBase : `${ticketsBase}${path.sep}`

		if (!resolved.startsWith(baseWithSep)) {
			throw new InvalidArgumentError('Ruta de archivo adjunto fuera del directorio permitido.')
		}
		return resolved
	}

	async readAttachment(relativePath: string): Promise<Buffer> {
		const absolutePath = this.resolveSafePath(relativePath)
		return fs.readFile(absolutePath)
	}

	async deleteFile(relativePath: string | null | undefined): Promise<void> {
		if (!relativePath) return
		const absolutePath = this.resolveSafePath(relativePath)
		try {
			await fs.unlink(absolutePath)
		} catch (error: unknown) {
			if ((error as NodeJS.ErrnoException)?.code !== 'ENOENT') {
				throw error
			}
		}
	}

	private validateAndDetectFormat(buffer: Buffer): AllowedFileFormat {
		if (!Buffer.isBuffer(buffer) || buffer.byteLength === 0) {
			throw new InvalidArgumentError('El archivo adjunto está vacío o es inválido.')
		}
		if (buffer.byteLength > MAX_TICKET_ATTACHMENT_BYTES) {
			throw new InvalidArgumentError('El archivo adjunto excede el tamaño máximo permitido de 10 MB.')
		}
		const matched = ALLOWED_FORMATS.find(fmt => fmt.matchesMagic(buffer))
		if (!matched) {
			throw new InvalidArgumentError(
				'Formato de archivo no válido. Solo se permiten imágenes JPG, PNG, WebP o documentos PDF reales.'
			)
		}
		return matched
	}
}
