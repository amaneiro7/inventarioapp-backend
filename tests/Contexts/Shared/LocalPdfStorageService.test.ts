import * as fs from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'
import { LocalPdfStorageService } from '../../../src/Contexts/Shared/infrastructure/storage/LocalPdfStorageService'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'

describe('LocalPdfStorageService', () => {
	let tempDir: string
	let storage: LocalPdfStorageService

	beforeEach(async () => {
		tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'inv-pdf-test-'))
		storage = new LocalPdfStorageService(tempDir)
	})

	afterEach(async () => {
		await fs.rm(tempDir, { recursive: true, force: true })
	})

	it('should save a valid PDF buffer and delete it safely', async () => {
		const validPdf = Buffer.from('%PDF-1.7\n%Test PDF content\n%%EOF', 'utf8')
		const saved = await storage.saveManualPdf({
			buffer: validPdf,
			originalName: '../../malicious/guia-vpn.pdf'
		})

		expect(saved.filePath).toMatch(/^manuals\/[0-9a-f-]+\.pdf$/)
		expect(saved.originalFileName).toBe('guia-vpn.pdf')
		expect(saved.fileSizeBytes).toBe(validPdf.byteLength)
		expect(saved.mimeType).toBe('application/pdf')

		const absPath = storage.resolveSafePath(saved.filePath)
		const stored = await fs.readFile(absPath)
		expect(stored.equals(validPdf)).toBe(true)

		await storage.deleteFile(saved.filePath)
		await expect(fs.access(absPath)).rejects.toThrow()
		// Should silently ignore deleting already removed file
		await expect(storage.deleteFile(saved.filePath)).resolves.toBeUndefined()
	})

	it('should reject empty buffers and files without %PDF- magic header', async () => {
		await expect(
			storage.saveManualPdf({
				buffer: Buffer.alloc(0),
				originalName: 'empty.pdf'
			})
		).rejects.toThrow(InvalidArgumentError)

		await expect(
			storage.saveManualPdf({
				buffer: Buffer.from('MZ\x90\x00not-a-pdf', 'utf8'),
				originalName: 'fake.pdf'
			})
		).rejects.toThrow(InvalidArgumentError)
	})

	it('should reject path traversal and absolute paths in resolveSafePath', () => {
		expect(() => storage.resolveSafePath('../outside.pdf')).toThrow(InvalidArgumentError)
		expect(() => storage.resolveSafePath('manuals/../../outside.pdf')).toThrow(InvalidArgumentError)
		expect(() => storage.resolveSafePath('/etc/passwd')).toThrow(InvalidArgumentError)
	})
})
