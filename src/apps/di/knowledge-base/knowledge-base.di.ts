import { asClass, type AwilixContainer } from 'awilix'
import { SequelizeManualRepository } from '../../../Contexts/KnowledgeBase/Manual/infrastructure/sequelize/SequelizeManualRepository'
import { ManualFinderAll } from '../../../Contexts/KnowledgeBase/Manual/application/ManualFinderAll'
import { ManualFinder } from '../../../Contexts/KnowledgeBase/Manual/application/ManualFinder'
import { ManualCreator } from '../../../Contexts/KnowledgeBase/Manual/application/ManualCreator'
import { ManualUpdater } from '../../../Contexts/KnowledgeBase/Manual/application/ManualUpdater'
import { ManualPublisher } from '../../../Contexts/KnowledgeBase/Manual/application/ManualPublisher'
import { ManualDownloader } from '../../../Contexts/KnowledgeBase/Manual/application/ManualDownloader'
import { ManualRemover } from '../../../Contexts/KnowledgeBase/Manual/application/ManualRemover'
import { SequelizeKnownErrorRepository } from '../../../Contexts/KnowledgeBase/KnownError/infrastructure/sequelize/SequelizeKnownErrorRepository'
import { KnownErrorFinderAll } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorFinderAll'
import { KnownErrorFinder } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorFinder'
import { KnownErrorCreator } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorCreator'
import { KnownErrorUpdater } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorUpdater'
import { KnownErrorVerifier } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorVerifier'
import { KnownErrorRemover } from '../../../Contexts/KnowledgeBase/KnownError/application/KnownErrorRemover'
import { ManualGetAllController } from '../../controllers/knowledge-base/manual.get-all.controller'
import { ManualGetController } from '../../controllers/knowledge-base/manual.get.controller'
import { ManualPostController } from '../../controllers/knowledge-base/manual.post.controller'
import { ManualPatchController } from '../../controllers/knowledge-base/manual.patch.controller'
import { ManualPublishController } from '../../controllers/knowledge-base/manual.publish.controller'
import { ManualDownloadController } from '../../controllers/knowledge-base/manual.download.controller'
import { ManualDeleteController } from '../../controllers/knowledge-base/manual.delete.controller'
import { KnownErrorGetAllController } from '../../controllers/knowledge-base/known-error.get-all.controller'
import { KnownErrorGetController } from '../../controllers/knowledge-base/known-error.get.controller'
import { KnownErrorPostController } from '../../controllers/knowledge-base/known-error.post.controller'
import { KnownErrorPatchController } from '../../controllers/knowledge-base/known-error.patch.controller'
import { KnownErrorVerifyController } from '../../controllers/knowledge-base/known-error.verify.controller'
import { KnownErrorDeleteController } from '../../controllers/knowledge-base/known-error.delete.controller'
import { SequelizeKnowledgeBaseDashboardRepository } from '../../../Contexts/KnowledgeBase/Shared/infrastructure/sequelize/SequelizeKnowledgeBaseDashboardRepository'
import { KnowledgeBaseDashboard } from '../../../Contexts/KnowledgeBase/Shared/application/KnowledgeBaseDashboard'
import { KnowledgeBaseDashboardGetController } from '../../controllers/knowledge-base/knowledge-base-dashboard.controller'

export enum KnowledgeBaseDependencies {
	ManualRepository = 'manualRepository',
	ManualFinderAll = 'manualFinderAll',
	ManualFinder = 'manualFinder',
	ManualCreator = 'manualCreator',
	ManualUpdater = 'manualUpdater',
	ManualPublisher = 'manualPublisher',
	ManualDownloader = 'manualDownloader',
	ManualRemover = 'manualRemover',
	ManualGetAllController = 'manualGetAllController',
	ManualGetController = 'manualGetController',
	ManualPostController = 'manualPostController',
	ManualPatchController = 'manualPatchController',
	ManualPublishController = 'manualPublishController',
	ManualDownloadController = 'manualDownloadController',
	ManualDeleteController = 'manualDeleteController',

	KnownErrorRepository = 'knownErrorRepository',
	KnownErrorFinderAll = 'knownErrorFinderAll',
	KnownErrorFinder = 'knownErrorFinder',
	KnownErrorCreator = 'knownErrorCreator',
	KnownErrorUpdater = 'knownErrorUpdater',
	KnownErrorVerifier = 'knownErrorVerifier',
	KnownErrorRemover = 'knownErrorRemover',
	KnownErrorGetAllController = 'knownErrorGetAllController',
	KnownErrorGetController = 'knownErrorGetController',
	KnownErrorPostController = 'knownErrorPostController',
	KnownErrorPatchController = 'knownErrorPatchController',
	KnownErrorVerifyController = 'knownErrorVerifyController',
	KnownErrorDeleteController = 'knownErrorDeleteController',
	DashboardRepository = 'knowledgeBaseDashboardRepository',
	Dashboard = 'knowledgeBaseDashboard',
	DashboardController = 'knowledgeBaseDashboardGetController'
}

export const register = (container: AwilixContainer) => {
	container.register({
		[KnowledgeBaseDependencies.ManualRepository]: asClass(SequelizeManualRepository).singleton(),
		[KnowledgeBaseDependencies.ManualFinderAll]: asClass(ManualFinderAll),
		[KnowledgeBaseDependencies.ManualFinder]: asClass(ManualFinder),
		[KnowledgeBaseDependencies.ManualCreator]: asClass(ManualCreator),
		[KnowledgeBaseDependencies.ManualUpdater]: asClass(ManualUpdater),
		[KnowledgeBaseDependencies.ManualPublisher]: asClass(ManualPublisher),
		[KnowledgeBaseDependencies.ManualDownloader]: asClass(ManualDownloader),
		[KnowledgeBaseDependencies.ManualRemover]: asClass(ManualRemover),
		[KnowledgeBaseDependencies.ManualGetAllController]: asClass(ManualGetAllController),
		[KnowledgeBaseDependencies.ManualGetController]: asClass(ManualGetController),
		[KnowledgeBaseDependencies.ManualPostController]: asClass(ManualPostController),
		[KnowledgeBaseDependencies.ManualPatchController]: asClass(ManualPatchController),
		[KnowledgeBaseDependencies.ManualPublishController]: asClass(ManualPublishController),
		[KnowledgeBaseDependencies.ManualDownloadController]: asClass(ManualDownloadController),
		[KnowledgeBaseDependencies.ManualDeleteController]: asClass(ManualDeleteController),

		[KnowledgeBaseDependencies.KnownErrorRepository]: asClass(SequelizeKnownErrorRepository).singleton(),
		[KnowledgeBaseDependencies.KnownErrorFinderAll]: asClass(KnownErrorFinderAll),
		[KnowledgeBaseDependencies.KnownErrorFinder]: asClass(KnownErrorFinder),
		[KnowledgeBaseDependencies.KnownErrorCreator]: asClass(KnownErrorCreator),
		[KnowledgeBaseDependencies.KnownErrorUpdater]: asClass(KnownErrorUpdater),
		[KnowledgeBaseDependencies.KnownErrorVerifier]: asClass(KnownErrorVerifier),
		[KnowledgeBaseDependencies.KnownErrorRemover]: asClass(KnownErrorRemover),
		[KnowledgeBaseDependencies.KnownErrorGetAllController]: asClass(KnownErrorGetAllController),
		[KnowledgeBaseDependencies.KnownErrorGetController]: asClass(KnownErrorGetController),
		[KnowledgeBaseDependencies.KnownErrorPostController]: asClass(KnownErrorPostController),
		[KnowledgeBaseDependencies.KnownErrorPatchController]: asClass(KnownErrorPatchController),
		[KnowledgeBaseDependencies.KnownErrorVerifyController]: asClass(KnownErrorVerifyController),
		[KnowledgeBaseDependencies.KnownErrorDeleteController]: asClass(KnownErrorDeleteController),
		[KnowledgeBaseDependencies.DashboardRepository]: asClass(SequelizeKnowledgeBaseDashboardRepository).singleton(),
		[KnowledgeBaseDependencies.Dashboard]: asClass(KnowledgeBaseDashboard),
		[KnowledgeBaseDependencies.DashboardController]: asClass(KnowledgeBaseDashboardGetController)
	})
}
