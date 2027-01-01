import { EmployeeDoesNotExistError } from '../domain/Errors/EmployeeDoesNotExistError'
import { HierarchyLevel } from '../../Unidad/domain/entity/hierarchyLevelTranslations'
import { AppSettingDefaults, AppSettingKeys } from '../../../AppSettings/domain/entity/SettingsKeys'
import type { SettingsFinder } from '../../../AppSettings/application/SettingsFinder'
import type { EmployeeSignatureDto } from '../domain/entity/EmployeeSignatureDto.dto'
import type { EmployeeRepository } from '../domain/Repository/EmployeeRepository'

const UNIFORM_NOT_FOUND_MESSAGE = 'No se encontró un empleado activo para el identificador proporcionado.'

export class EmployeeSignatureFinder {
	private readonly employeeRepository: EmployeeRepository
	private readonly settingsFinder?: SettingsFinder

	constructor({
		employeeRepository,
		settingsFinder
	}: {
		employeeRepository: EmployeeRepository
		settingsFinder?: SettingsFinder
	}) {
		this.employeeRepository = employeeRepository
		this.settingsFinder = settingsFinder
	}

	async run({ identifier }: { identifier: string }): Promise<EmployeeSignatureDto> {
		const cleanIdentifier = identifier.trim().toLowerCase()
		const isCode = !isNaN(Number(cleanIdentifier))

		// 1. Buscar al empleado por userName o por código
		const employee = isCode
			? await this.employeeRepository.findByEmployeeCode(Number(cleanIdentifier))
			: await this.employeeRepository.findByUserName(cleanIdentifier)

		// 2. Respuesta 404 uniforme para no revelar si el usuario existe o causó baja
		if (!employee || !employee.isStillWorking) {
			throw new EmployeeDoesNotExistError({ message: UNIFORM_NOT_FOUND_MESSAGE })
		}

		// 3. Respetar flag configurable en `settings` para exponer teléfonos además de extensiones
		const includePhone = this.settingsFinder
			? await this.settingsFinder.findAsBoolean({
					key: AppSettingKeys.SECURITY.PUBLIC_SIGNATURE_INCLUDE_PHONE,
					fallback: AppSettingDefaults.SECURITY.PUBLIC_SIGNATURE_INCLUDE_PHONE
				})
			: AppSettingDefaults.SECURITY.PUBLIC_SIGNATURE_INCLUDE_PHONE

		// 4. Mapear y sanitizar la información para la firma
		const { userName, name, lastName, email, phone, extension, cargo, unidad, location } = employee
		const phoneNumber = includePhone ? [...(extension ?? []), ...(phone ?? [])] : [...(extension ?? [])]
		const phoneNumberText = phoneNumber
			.map(tel => this.formatearTelefono(tel))
			.filter(Boolean)
			.map(formatted => `+58 ${formatted}`)
			.join(' / ')
		const levels = unidad?.full_chain?.levels ?? []

		return {
			userName,
			name: name ?? '',
			lastName: lastName ?? '',
			cargo: cargo?.name ?? '',
			vicepresidenciaEjecutiva: levels[HierarchyLevel.VPE] ?? '',
			vicepresidencia: levels[HierarchyLevel.VP] ?? '',
			siteName: location?.name ?? '',
			typeOfSite: location?.typeOfSiteId ?? '',
			email: email ?? '',
			address: location?.site?.address ?? '',
			numbers: phoneNumberText ?? ''
		}
	}

	private formatearTelefono(numero?: string) {
		if (!numero) {
			return ''
		}
		const limpio = numero.replace(/\D/g, '')
		const match = limpio.match(/^(\d{4})(\d{3})(\d{4})$/)
		if (match) {
			return `(${match[1]})-${match[2]}.${match[3]}`
		}
		return ''
	}
}
