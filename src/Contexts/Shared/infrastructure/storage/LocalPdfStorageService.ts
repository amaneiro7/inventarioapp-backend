import { randomUUID } from 'node:crypto'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { InvalidArgumentError } from '../../domain/errors/ApiError'
import { config } from '../config'

const MAX_PDF_BYTES = 15 * 1024 * 1024
const PDF_MAGIC_HEADER = '%PDF-'

export interface SavedPdfMetadata {
	filePath: string
	originalFileName: string
	fileSizeBytes: number
	mimeType: string
}

/**
 * @description Manages safe local filesystem storage for Manual PDF attachments under `UPLOAD_DIR`.
 */
export class LocalPdfStorageService {
	private readonly baseDir: string

	constructor(baseDir: string = config.uploadDir) {
		const effectiveBaseDir = typeof baseDir === 'string' && baseDir.trim() ? baseDir : config.uploadDir
		this.baseDir = path.resolve(process.cwd(), effectiveBaseDir)
	}

	async saveManualPdf({ buffer, originalName }: { buffer: Buffer; originalName: string }): Promise<SavedPdfMetadata> {
		this.validatePdfBuffer(buffer)

		const sanitizedOriginal = path.basename(originalName || 'manual.pdf').slice(0, 255)
		const relativePath = path.posix.join('manuals', `${randomUUID()}.pdf`)
		const absolutePath = this.resolveSafePath(relativePath)

		await fs.mkdir(path.dirname(absolutePath), { recursive: true })
		await fs.writeFile(absolutePath, buffer)

		return {
			filePath: relativePath,
			originalFileName: sanitizedOriginal,
			fileSizeBytes: buffer.byteLength,
			mimeType: 'application/pdf'
		}
	}

	resolveSafePath(relativePath: string): string {
		if (!relativePath || path.isAbsolute(relativePath)) {
			throw new InvalidArgumentError('Ruta de archivo inválida.')
		}
		const normalized = path.normalize(relativePath)
		const resolved = path.resolve(this.baseDir, normalized)
		const baseWithSep = this.baseDir.endsWith(path.sep) ? this.baseDir : `${this.baseDir}${path.sep}`

		if (!resolved.startsWith(baseWithSep)) {
			throw new InvalidArgumentError('Ruta de archivo fuera del directorio permitido.')
		}
		return resolved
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

	private validatePdfBuffer(buffer: Buffer): void {
		if (!Buffer.isBuffer(buffer) || buffer.byteLength === 0) {
			throw new InvalidArgumentError('El archivo PDF está vacío o es inválido.')
		}
		if (buffer.byteLength > MAX_PDF_BYTES) {
			throw new InvalidArgumentError('El archivo PDF excede el tamaño máximo permitido de 15 MB.')
		}
		const header = buffer.subarray(0, PDF_MAGIC_HEADER.length).toString('ascii')
		if (header !== PDF_MAGIC_HEADER) {
			throw new InvalidArgumentError('El archivo adjunto no corresponde a un documento PDF válido.')
		}
	}
}
