import { randomUUID } from 'node:crypto'
import { Manual } from '../../../src/Contexts/KnowledgeBase/Manual/domain/entity/Manual'
import {
	ManualFormatEnum,
	ManualStatusEnum,
	ManualTypeEnum
} from '../../../src/Contexts/KnowledgeBase/Manual/domain/entity/Manual.dto'
import { ManualPublishRequirementsError } from '../../../src/Contexts/KnowledgeBase/Manual/domain/errors/ManualErrors'
import { ManualCreatedDomainEvent } from '../../../src/Contexts/KnowledgeBase/Manual/domain/event/ManualCreatedDomainEvent'
import { ManualPublishedDomainEvent } from '../../../src/Contexts/KnowledgeBase/Manual/domain/event/ManualPublishedDomainEvent'
import { ManualRemovedDomainEvent } from '../../../src/Contexts/KnowledgeBase/Manual/domain/event/ManualRemovedDomainEvent'
import { ManualSlug } from '../../../src/Contexts/KnowledgeBase/Manual/domain/valueObject/ManualSlug'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'

describe('Manual Domain Entity & Value Objects', () => {
	const authorId = randomUUID()
	const modelId = randomUUID()
	const softwareId = randomUUID()

	it('should create Manual as DRAFT, normalize slug from title, and emit ManualCreatedDomainEvent', () => {
		const manual = Manual.create({
			title: 'Configuración Inicial de Impresora Térmica',
			summary: 'Guía rápida para impresoras de red',
			manualType: ManualTypeEnum.INSTALLATION,
			format: ManualFormatEnum.MARKDOWN,
			content: '# Paso 1\nConectar el cable Ethernet.',
			filePath: null,
			originalFileName: null,
			fileSizeBytes: null,
			mimeType: null,
			documentVersion: '1.0',
			status: ManualStatusEnum.DRAFT,
			authorUserId: authorId,
			updatedByUserId: null,
			categoryIds: ['printers', 'printers'],
			modelIds: [modelId],
			softwareIds: [softwareId],
			operatingSystemFamilyIds: ['windows-11']
		})

		expect(manual.slugValue).toBe('configuracion-inicial-de-impresora-termica')
		expect(manual.categoryIdsValue).toEqual(['printers'])
		expect(manual.modelIdsValue).toEqual([modelId])
		expect(manual.softwareIdsValue).toEqual([softwareId])
		expect(manual.operatingSystemFamilyIdsValue).toEqual(['windows-11'])
		expect(manual.statusValue).toBe(ManualStatusEnum.DRAFT)
		expect(manual.publishedAtValue).toBeNull()
		expect(manual.pullDomainEvents()[0]).toBeInstanceOf(ManualCreatedDomainEvent)
	})

	it('should enforce format & content/file requirements when publishing a Manual', () => {
		const pdfManual = Manual.create({
			title: 'Manual sin PDF',
			summary: null,
			manualType: ManualTypeEnum.USER_GUIDE,
			format: ManualFormatEnum.PDF,
			content: null,
			filePath: null,
			originalFileName: null,
			fileSizeBytes: null,
			mimeType: null,
			documentVersion: '1.0',
			status: ManualStatusEnum.DRAFT,
			authorUserId: authorId,
			updatedByUserId: null
		})

		expect(() => pdfManual.publish(authorId)).toThrow(ManualPublishRequirementsError)

		expect(() =>
			Manual.create({
				title: 'Manual híbrido incompleto',
				summary: null,
				manualType: ManualTypeEnum.CONFIGURATION,
				format: ManualFormatEnum.HYBRID,
				content: '# Solo markdown',
				filePath: null,
				originalFileName: null,
				fileSizeBytes: null,
				mimeType: null,
				documentVersion: '1.0',
				status: ManualStatusEnum.PUBLISHED,
				authorUserId: authorId,
				updatedByUserId: null
			})
		).toThrow(ManualPublishRequirementsError)
	})

	it('should publish a valid HYBRID manual, emit ManualPublishedDomainEvent, and emit ManualRemovedDomainEvent on delete', () => {
		const manual = Manual.create({
			title: 'Manual Híbrido Completo',
			summary: null,
			manualType: ManualTypeEnum.MAINTENANCE,
			format: ManualFormatEnum.HYBRID,
			content: '## Mantenimiento preventivo',
			filePath: null,
			originalFileName: null,
			fileSizeBytes: null,
			mimeType: null,
			documentVersion: '2.1',
			status: ManualStatusEnum.DRAFT,
			authorUserId: authorId,
			updatedByUserId: null
		})
		manual.pullDomainEvents()

		manual.attachFile({
			filePath: 'manuals/2026/12/manual.pdf',
			originalFileName: 'manual.pdf',
			fileSizeBytes: 2048,
			mimeType: 'application/pdf'
		})
		manual.publish(authorId)

		expect(manual.statusValue).toBe(ManualStatusEnum.PUBLISHED)
		expect(manual.publishedAtValue).toBeInstanceOf(Date)
		expect(manual.pullDomainEvents()[0]).toBeInstanceOf(ManualPublishedDomainEvent)

		manual.delete()
		expect(manual.pullDomainEvents()[0]).toBeInstanceOf(ManualRemovedDomainEvent)
	})

	it('should preserve M:N relation IDs when hydrating from ManualDto', () => {
		const hydrated = Manual.fromPrimitives({
			id: randomUUID(),
			title: 'Manual Hidratado',
			slug: 'manual-hidratado',
			summary: null,
			manualType: ManualTypeEnum.POLICY,
			format: ManualFormatEnum.MARKDOWN,
			content: 'Contenido',
			filePath: null,
			originalFileName: null,
			fileSizeBytes: null,
			mimeType: null,
			documentVersion: '1.0',
			status: ManualStatusEnum.PUBLISHED,
			authorUserId: authorId,
			updatedByUserId: null,
			publishedAt: new Date(),
			version: 1,
			categories: [{ id: 'cat-1', name: 'Laptops' } as never],
			models: [{ id: modelId, name: 'ThinkPad' } as never],
			softwares: [{ id: softwareId, name: 'VPN' } as never],
			operatingSystemFamilies: [{ id: 'windows-11', name: 'Windows 11' } as never]
		})

		expect(hydrated.categoryIdsValue).toEqual(['cat-1'])
		expect(hydrated.modelIdsValue).toEqual([modelId])
		expect(hydrated.softwareIdsValue).toEqual([softwareId])
		expect(hydrated.operatingSystemFamilyIdsValue).toEqual(['windows-11'])
	})

	it('should reject invalid ManualSlug format', () => {
		expect(() => new ManualSlug('Slug Invalido!')).toThrow(InvalidArgumentError)
	})
})
