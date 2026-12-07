import { asClass, type AwilixContainer } from 'awilix'
import { SequelizeOperatingSystemFamilyRepository } from '../../../Contexts/Features/OperatingSystem/OperatingSystemFamily/infrastructure/sequelize/SequelizeOperatingSystemFamilyRepository'
import { OperatingSystemFamilyFinderAll } from '../../../Contexts/Features/OperatingSystem/OperatingSystemFamily/application/OperatingSystemFinderAll'
import { OperatingSystemFamilyGetAllController } from '../../controllers/operating-system/operating-system-family.get-all.controller'

export enum OperatingSystemFamilyDependencies {
	Repository = 'operatingSystemFamilyRepository',
	FinderAll = 'operatingSystemFamilyFinderAll',
	GetAllController = 'operatingSystemFamilyGetAllController'
}

export const register = (container: AwilixContainer) => {
	container.register({
		[OperatingSystemFamilyDependencies.Repository]: asClass(SequelizeOperatingSystemFamilyRepository).singleton(),
		[OperatingSystemFamilyDependencies.FinderAll]: asClass(OperatingSystemFamilyFinderAll),
		[OperatingSystemFamilyDependencies.GetAllController]: asClass(OperatingSystemFamilyGetAllController)
	})
}
