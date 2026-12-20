import { InvalidArgumentError } from '../../../../../Shared/domain/errors/ApiError'
import { type OperatingSystemRepository } from '../repository/OperatingSystemRepository'

export class OperatingSystemUniquenessChecker {
	constructor(private readonly repository: OperatingSystemRepository) {}

	async ensureUnique(
		params: {
			name?: string
			version?: string | null
			buildNumber?: string | null
		},
		excludeId?: string
	): Promise<void> {
		if (params.name) {
			const existingByName = await this.repository.findByName(params.name)
			if (existingByName && existingByName.id !== excludeId) {
				throw new InvalidArgumentError(
					`Ya existe una versión de sistema operativo con el nombre '${params.name}'.`
				)
			}
		}

		if (params.version) {
			const existingByVersion = await this.repository.findByVersion(params.version)
			if (existingByVersion && existingByVersion.id !== excludeId) {
				throw new InvalidArgumentError(`Ya existe un sistema operativo con la versión '${params.version}'.`)
			}
		}

		if (params.buildNumber) {
			const existingByBuild = await this.repository.findByBuildNumber(params.buildNumber)
			if (existingByBuild && existingByBuild.id !== excludeId) {
				throw new InvalidArgumentError(
					`Ya existe un sistema operativo con el número de compilación '${params.buildNumber}'.`
				)
			}
		}
	}
}
