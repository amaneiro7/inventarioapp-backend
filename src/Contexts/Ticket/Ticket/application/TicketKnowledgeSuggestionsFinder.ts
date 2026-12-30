import { QueryTypes } from 'sequelize'
import { sequelize } from '../../../Shared/infrastructure/persistance/Sequelize/SequelizeConfig'
import { ManualStatusEnum } from '../../../KnowledgeBase/Manual/domain/entity/Manual.dto'
import { KnownErrorStatusEnum } from '../../../KnowledgeBase/KnownError/domain/entity/KnownError.dto'
import { type DeviceRepository } from '../../../Device/Device/domain/repository/DeviceRepository'
import { type TicketRepository } from '../domain/repository/TicketRepository'
import { requireTicket } from './TicketScopeValidator'

export interface TicketKnowledgeManualSuggestion {
	id: string
	title: string
	slug: string
	summary: string | null
	manualType: string
	format: string
}

export interface TicketKnowledgeErrorSuggestion {
	id: string
	code: string
	title: string
	severity: string
	status: string
	workaround: string | null
	occurrenceCount: number
}

export interface TicketKnowledgeSuggestionsDto {
	manuals: TicketKnowledgeManualSuggestion[]
	knownErrors: TicketKnowledgeErrorSuggestion[]
}

export class TicketKnowledgeSuggestionsFinder {
	private readonly ticketRepository: TicketRepository
	private readonly deviceRepository?: DeviceRepository

	constructor({
		ticketRepository,
		deviceRepository
	}: {
		ticketRepository: TicketRepository
		deviceRepository?: DeviceRepository
	}) {
		this.ticketRepository = ticketRepository
		this.deviceRepository = deviceRepository
	}

	async run(params: {
		ticketId?: string
		softwareId?: string
		modelId?: string
		categoryId?: string
		operatingSystemFamilyId?: string
	}): Promise<TicketKnowledgeSuggestionsDto> {
		let softwareId = params.softwareId
		let modelId = params.modelId
		let categoryId = params.categoryId
		let operatingSystemFamilyId = params.operatingSystemFamilyId

		if (params.ticketId) {
			const ticket = await requireTicket(this.ticketRepository, params.ticketId)
			softwareId = softwareId ?? ticket.softwareId ?? undefined

			if (ticket.deviceId && this.deviceRepository) {
				const device = await this.deviceRepository.findById(ticket.deviceId)
				if (device) {
					modelId = modelId ?? device.modelId
					categoryId = categoryId ?? device.categoryId
					operatingSystemFamilyId =
						operatingSystemFamilyId ?? device.computer?.operatingSystem?.operatingSystemFamilyId
				}
			}
		}

		if (!softwareId && !modelId && !categoryId && !operatingSystemFamilyId) {
			return { manuals: [], knownErrors: [] }
		}

		const replacements = {
			publishedStatus: ManualStatusEnum.PUBLISHED,
			activeStatuses: [KnownErrorStatusEnum.ACTIVE, KnownErrorStatusEnum.MITIGATED],
			softwareId: softwareId ?? null,
			modelId: modelId ?? null,
			categoryId: categoryId ?? null,
			osFamilyId: operatingSystemFamilyId ?? null
		}

		const manualConditions: string[] = []
		const errorConditions: string[] = []

		if (softwareId) {
			manualConditions.push(
				'EXISTS (SELECT 1 FROM manual_software ms WHERE ms.manual_id = m.id AND ms.software_id = :softwareId)'
			)
			errorConditions.push(
				'EXISTS (SELECT 1 FROM known_error_software kes WHERE kes.known_error_id = ke.id AND kes.software_id = :softwareId)'
			)
		}
		if (modelId) {
			manualConditions.push(
				'EXISTS (SELECT 1 FROM manual_models mm WHERE mm.manual_id = m.id AND mm.model_id = :modelId)'
			)
			errorConditions.push(
				'EXISTS (SELECT 1 FROM known_error_models kem WHERE kem.known_error_id = ke.id AND kem.model_id = :modelId)'
			)
		}
		if (categoryId) {
			manualConditions.push(
				'EXISTS (SELECT 1 FROM manual_categories mc WHERE mc.manual_id = m.id AND mc.category_id = :categoryId)'
			)
			errorConditions.push(
				'EXISTS (SELECT 1 FROM known_error_categories kec WHERE kec.known_error_id = ke.id AND kec.category_id = :categoryId)'
			)
		}
		if (operatingSystemFamilyId) {
			manualConditions.push(
				'EXISTS (SELECT 1 FROM manual_os_families mo WHERE mo.manual_id = m.id AND mo.operating_system_family_id = :osFamilyId)'
			)
			errorConditions.push(
				'EXISTS (SELECT 1 FROM known_error_os_families keo WHERE keo.known_error_id = ke.id AND keo.operating_system_family_id = :osFamilyId)'
			)
		}

		const [manuals, knownErrors] = await Promise.all([
			sequelize.query<TicketKnowledgeManualSuggestion>(
				`
				SELECT
					m.id,
					m.title,
					m.slug,
					m.summary,
					m.manual_type AS "manualType",
					m.format
				FROM manuals m
				WHERE m.status = :publishedStatus
					AND (${manualConditions.join(' OR ')})
				ORDER BY m.published_at DESC NULLS LAST, m.updated_at DESC
				LIMIT 5
				`,
				{ replacements, type: QueryTypes.SELECT }
			),
			sequelize.query<TicketKnowledgeErrorSuggestion>(
				`
				SELECT
					ke.id,
					ke.code,
					ke.title,
					ke.severity,
					ke.status,
					ke.workaround,
					ke.occurrence_count AS "occurrenceCount"
				FROM known_errors ke
				WHERE ke.status IN (:activeStatuses)
					AND (${errorConditions.join(' OR ')})
				ORDER BY ke.occurrence_count DESC, ke.updated_at DESC
				LIMIT 5
				`,
				{ replacements, type: QueryTypes.SELECT }
			)
		])

		return { manuals, knownErrors }
	}
}
