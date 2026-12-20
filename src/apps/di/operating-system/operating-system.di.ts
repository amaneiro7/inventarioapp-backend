import { asClass, type AwilixContainer } from 'awilix'
import { SequelizeOperatingSystemRepository } from '../../../Contexts/Features/OperatingSystem/OperatingSystem/infraesructure/sequelize/SequelizeOperatingSystemRepository'
import { OperatingSystemFinderAll } from '../../../Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemFinderAll'
import { OperatingSystemFinder } from '../../../Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemFinder'
import { OperatingSystemCreator } from '../../../Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemCreator'
import { OperatingSystemUpdater } from '../../../Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemUpdater'
import { OperatingSystemRemover } from '../../../Contexts/Features/OperatingSystem/OperatingSystem/application/OperatingSystemRemover'
import { OperatingSystemGetAllController } from '../../controllers/operating-system/operating-system.get-all.controller'
import { OperatingSystemGetController } from '../../controllers/operating-system/operating-system.get.controller'
import { OperatingSystemPostController } from '../../controllers/operating-system/operating-system.post.controller'
import { OperatingSystemPatchController } from '../../controllers/operating-system/operating-system.patch.controller'
import { OperatingSystemDeleteController } from '../../controllers/operating-system/operating-system.delete.controller'

export enum OperatingSystemDependencies {
	Repository = 'operatingSystemRepository',
	FinderAll = 'operatingSystemFinderAll',
	Finder = 'operatingSystemFinder',
	Creator = 'operatingSystemCreator',
	Updater = 'operatingSystemUpdater',
	Remover = 'operatingSystemRemover',
	GetAllController = 'operatingSystemGetAllController',
	GetController = 'operatingSystemGetController',
	PostController = 'operatingSystemPostController',
	PatchController = 'operatingSystemPatchController',
	DeleteController = 'operatingSystemDeleteController'
}

export const register = (container: AwilixContainer) => {
	container.register({
		[OperatingSystemDependencies.Repository]: asClass(SequelizeOperatingSystemRepository).singleton(),
		[OperatingSystemDependencies.FinderAll]: asClass(OperatingSystemFinderAll),
		[OperatingSystemDependencies.Finder]: asClass(OperatingSystemFinder),
		[OperatingSystemDependencies.Creator]: asClass(OperatingSystemCreator),
		[OperatingSystemDependencies.Updater]: asClass(OperatingSystemUpdater),
		[OperatingSystemDependencies.Remover]: asClass(OperatingSystemRemover),
		[OperatingSystemDependencies.GetAllController]: asClass(OperatingSystemGetAllController),
		[OperatingSystemDependencies.GetController]: asClass(OperatingSystemGetController),
		[OperatingSystemDependencies.PostController]: asClass(OperatingSystemPostController),
		[OperatingSystemDependencies.PatchController]: asClass(OperatingSystemPatchController),
		[OperatingSystemDependencies.DeleteController]: asClass(OperatingSystemDeleteController)
	})
}
