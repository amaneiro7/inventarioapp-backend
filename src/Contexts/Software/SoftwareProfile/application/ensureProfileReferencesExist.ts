import { InvalidArgumentError } from '../../../Shared/domain/errors/ApiError'
import { type CargoRepository } from '../../../employee/Cargo/domain/repository/CargoRepository'
import { type CategoryRepository } from '../../../Category/Category/domain/repository/CategoryRepository'
import { SoftwareDoesNotExistError } from '../../Software/domain/errors/SoftwareErrors'
import { type SoftwareRepository } from '../../Software/domain/repository/SoftwareRepository'
import { SoftwareLicenseDoesNotExistError } from '../../SoftwareLicense/domain/errors/SoftwareLicenseErrors'
import { type SoftwareLicenseRepository } from '../../SoftwareLicense/domain/repository/SoftwareLicenseRepository'
import { type SoftwareProfileItemInput } from '../domain/entity/SoftwareProfile.dto'

export async function ensureProfileReferencesExist({
	items,
	cargoIds,
	categoryIds,
	softwareRepository,
	softwareLicenseRepository,
	cargoRepository,
	categoryRepository
}: {
	items?: SoftwareProfileItemInput[]
	cargoIds?: string[]
	categoryIds?: string[]
	softwareRepository: SoftwareRepository
	softwareLicenseRepository: SoftwareLicenseRepository
	cargoRepository: CargoRepository
	categoryRepository: CategoryRepository
}): Promise<void> {
	const checks: Promise<void>[] = []

	if (items) {
		for (const item of items) {
			checks.push(
				softwareRepository.findById(item.softwareId).then(sw => {
					if (!sw) throw new SoftwareDoesNotExistError(item.softwareId)
				})
			)
			if (item.defaultLicenseId) {
				checks.push(
					softwareLicenseRepository.findById(item.defaultLicenseId).then(lic => {
						if (!lic) throw new SoftwareLicenseDoesNotExistError(item.defaultLicenseId!)
						if (lic.softwareId !== item.softwareId) {
							throw new InvalidArgumentError(
								`La licencia '${item.defaultLicenseId}' no corresponde al software '${item.softwareId}'.`
							)
						}
					})
				)
			}
		}
	}

	if (cargoIds && cargoIds.length > 0) {
		const uniqueCargos = [...new Set(cargoIds)]
		checks.push(
			cargoRepository.findByIds(uniqueCargos).then(found => {
				const foundSet = new Set(found.map(c => c.id))
				const missing = uniqueCargos.find(id => !foundSet.has(id))
				if (missing) throw new InvalidArgumentError(`El cargo '${missing}' no existe.`)
			})
		)
	}

	if (categoryIds && categoryIds.length > 0) {
		const uniqueCats = [...new Set(categoryIds)]
		checks.push(
			categoryRepository.findByIds(uniqueCats).then(found => {
				const foundSet = new Set(found.map(c => c.id))
				const missing = uniqueCats.find(id => !foundSet.has(id))
				if (missing) throw new InvalidArgumentError(`La categoría '${missing}' no existe.`)
			})
		)
	}

	await Promise.all(checks)
}
