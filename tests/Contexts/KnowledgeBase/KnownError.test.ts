import { randomUUID } from 'node:crypto'
import { KnownError } from '../../../src/Contexts/KnowledgeBase/KnownError/domain/entity/KnownError'
import {
	KnownErrorSeverityEnum,
	KnownErrorStatusEnum
} from '../../../src/Contexts/KnowledgeBase/KnownError/domain/entity/KnownError.dto'
import { KnownErrorCreatedDomainEvent } from '../../../src/Contexts/KnowledgeBase/KnownError/domain/event/KnownErrorCreatedDomainEvent'
import { KnownErrorRemovedDomainEvent } from '../../../src/Contexts/KnowledgeBase/KnownError/domain/event/KnownErrorRemovedDomainEvent'
import { KnownErrorVerifiedDomainEvent } from '../../../src/Contexts/KnowledgeBase/KnownError/domain/event/KnownErrorVerifiedDomainEvent'
import { InvalidArgumentError } from '../../../src/Contexts/Shared/domain/errors/ApiError'

describe('KnownError Domain Entity & Value Objects', () => {
	const reporterId = randomUUID()
	const verifierId = randomUUID()
	const modelId = randomUUID()
	const softwareId = randomUUID()

	it('should create KnownError, normalize code to uppercase, and emit KnownErrorCreatedDomainEvent', () => {
		const knownError = KnownError.create({
			code: ' ke-vpn-001 ',
			technicalCode: 'ERR_TUNNEL_RESET',
			title: 'Desconexión frecuente de cliente VPN en Windows 11',
			symptoms: 'La sesión VPN se cierra cada 15 minutos con código 403.',
			rootCause: 'MTU incompatible en adaptador virtual.',
			resolutionSteps: 'Ajustar MTU del adaptador virtual a 1380 y reiniciar servicio.',
			workaround: 'Reconectar manualmente.',
			severity: KnownErrorSeverityEnum.HIGH,
			status: KnownErrorStatusEnum.DRAFT,
			reportedByUserId: reporterId,
			verifiedByUserId: null,
			categoryIds: ['network'],
			modelIds: [modelId],
			softwareIds: [softwareId],
			operatingSystemFamilyIds: ['windows-11']
		})

		expect(knownError.codeValue).toBe('KE-VPN-001')
		expect(knownError.occurrenceCountValue).toBe(0)
		expect(knownError.statusValue).toBe(KnownErrorStatusEnum.DRAFT)
		expect(knownError.pullDomainEvents()[0]).toBeInstanceOf(KnownErrorCreatedDomainEvent)
	})

	it('should verify DRAFT KnownError into ACTIVE and emit KnownErrorVerifiedDomainEvent', () => {
		const knownError = KnownError.create({
			code: 'KE-002',
			technicalCode: null,
			title: 'Error de impresión financiera',
			symptoms: 'La cola de impresión queda en pausa tras timeout.',
			rootCause: null,
			resolutionSteps: 'Reiniciar spooler de impresión y limpiar trabajos pendientes.',
			workaround: null,
			severity: KnownErrorSeverityEnum.MEDIUM,
			status: KnownErrorStatusEnum.DRAFT,
			reportedByUserId: reporterId,
			verifiedByUserId: null
		})
		knownError.pullDomainEvents()

		knownError.incrementOccurrence()
		knownError.verify(verifierId)

		expect(knownError.occurrenceCountValue).toBe(1)
		expect(knownError.statusValue).toBe(KnownErrorStatusEnum.ACTIVE)
		expect(knownError.verifiedByUserIdValue).toBe(verifierId)
		expect(knownError.pullDomainEvents()[0]).toBeInstanceOf(KnownErrorVerifiedDomainEvent)

		knownError.delete()
		expect(knownError.pullDomainEvents()[0]).toBeInstanceOf(KnownErrorRemovedDomainEvent)
	})

	it('should reject invalid KnownErrorCode and negative occurrenceCount', () => {
		expect(() =>
			KnownError.create({
				code: 'bad code!',
				technicalCode: null,
				title: 'Título válido',
				symptoms: 'Síntomas suficientemente largos',
				rootCause: null,
				resolutionSteps: 'Pasos suficientemente largos',
				workaround: null,
				severity: KnownErrorSeverityEnum.LOW,
				status: KnownErrorStatusEnum.DRAFT,
				reportedByUserId: reporterId,
				verifiedByUserId: null
			})
		).toThrow(InvalidArgumentError)

		expect(() =>
			KnownError.create({
				code: 'KE-003',
				technicalCode: null,
				title: 'Título válido',
				symptoms: 'Síntomas suficientemente largos',
				rootCause: null,
				resolutionSteps: 'Pasos suficientemente largos',
				workaround: null,
				severity: KnownErrorSeverityEnum.LOW,
				status: KnownErrorStatusEnum.DRAFT,
				occurrenceCount: -1,
				reportedByUserId: reporterId,
				verifiedByUserId: null
			})
		).toThrow(InvalidArgumentError)
	})
})
