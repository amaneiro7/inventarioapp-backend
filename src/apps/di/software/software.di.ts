import { asClass, type AwilixContainer } from 'awilix'
import { SequelizeSoftwareRepository } from '../../../Contexts/Software/Software/infrastructure/sequelize/SequelizeSoftwareRepository'
import { SequelizeSoftwareDashboardRepository } from '../../../Contexts/Software/Software/infrastructure/sequelize/SequelizeSoftwareDashboardRepository'
import { SoftwareDashboard } from '../../../Contexts/Software/Software/application/SoftwareDashboard'
import { SoftwareFinderAll } from '../../../Contexts/Software/Software/application/SoftwareFinderAll'
import { SoftwareFinder } from '../../../Contexts/Software/Software/application/SoftwareFinder'
import { SoftwareCreator } from '../../../Contexts/Software/Software/application/SoftwareCreator'
import { SoftwareUpdater } from '../../../Contexts/Software/Software/application/SoftwareUpdater'
import { SoftwareRemover } from '../../../Contexts/Software/Software/application/SoftwareRemover'
import { SequelizeSoftwareLicenseRepository } from '../../../Contexts/Software/SoftwareLicense/infrastructure/sequelize/SequelizeSoftwareLicenseRepository'
import { SoftwareLicenseFinderAll } from '../../../Contexts/Software/SoftwareLicense/application/SoftwareLicenseFinderAll'
import { SoftwareLicenseFinder } from '../../../Contexts/Software/SoftwareLicense/application/SoftwareLicenseFinder'
import { SoftwareLicenseCreator } from '../../../Contexts/Software/SoftwareLicense/application/SoftwareLicenseCreator'
import { SoftwareLicenseUpdater } from '../../../Contexts/Software/SoftwareLicense/application/SoftwareLicenseUpdater'
import { SoftwareLicenseRemover } from '../../../Contexts/Software/SoftwareLicense/application/SoftwareLicenseRemover'
import { SequelizeSoftwareAssignmentRepository } from '../../../Contexts/Software/SoftwareAssignment/infrastructure/sequelize/SequelizeSoftwareAssignmentRepository'
import { SoftwareAssignmentFinderAll } from '../../../Contexts/Software/SoftwareAssignment/application/SoftwareAssignmentFinderAll'
import { SoftwareAssignmentFinder } from '../../../Contexts/Software/SoftwareAssignment/application/SoftwareAssignmentFinder'
import { SoftwareAssigner } from '../../../Contexts/Software/SoftwareAssignment/application/SoftwareAssigner'
import { SoftwareUnassigner } from '../../../Contexts/Software/SoftwareAssignment/application/SoftwareUnassigner'
import { SoftwareGetAllController } from '../../controllers/software/software.get-all.controller'
import { SoftwareGetController } from '../../controllers/software/software.get.controller'
import { SoftwarePostController } from '../../controllers/software/software.post.controller'
import { SoftwarePatchController } from '../../controllers/software/software.patch.controller'
import { SoftwareDeleteController } from '../../controllers/software/software.delete.controller'
import { SoftwareDashboardGetController } from '../../controllers/software/software-dashboard.controller'
import { SoftwareLicenseGetAllController } from '../../controllers/software/software-license.get-all.controller'
import { SoftwareLicenseGetController } from '../../controllers/software/software-license.get.controller'
import { SoftwareLicensePostController } from '../../controllers/software/software-license.post.controller'
import { SoftwareLicensePatchController } from '../../controllers/software/software-license.patch.controller'
import { SoftwareLicenseDeleteController } from '../../controllers/software/software-license.delete.controller'
import { SoftwareAssignmentGetAllController } from '../../controllers/software/software-assignment.get-all.controller'
import { SoftwareAssignmentGetController } from '../../controllers/software/software-assignment.get.controller'
import { SoftwareAssignmentPostController } from '../../controllers/software/software-assignment.post.controller'
import { SoftwareAssignmentUnassignController } from '../../controllers/software/software-assignment.unassign.controller'
import { PendingSoftwareDevicesFinder } from '../../../Contexts/Software/SoftwareAssignment/application/PendingSoftwareDevicesFinder'
import { PendingSoftwareDevicesGetController } from '../../controllers/software/software-assignment.pending-devices.get.controller'
import { SequelizeSoftwareProfileRepository } from '../../../Contexts/Software/SoftwareProfile/infrastructure/sequelize/SequelizeSoftwareProfileRepository'
import { SoftwareProfileCreator } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileCreator'
import { SoftwareProfileUpdater } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileUpdater'
import { SoftwareProfileFinder } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileFinder'
import { SoftwareProfileFinderAll } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileFinderAll'
import { SoftwareProfileRemover } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileRemover'
import { SoftwareProfileApplier } from '../../../Contexts/Software/SoftwareProfile/application/SoftwareProfileApplier'
import { DeviceSoftwareComplianceChecker } from '../../../Contexts/Software/SoftwareProfile/application/DeviceSoftwareComplianceChecker'
import { SoftwareProfileGetAllController } from '../../controllers/software/software-profile.get-all.controller'
import { SoftwareProfileGetController } from '../../controllers/software/software-profile.get.controller'
import { SoftwareProfilePostController } from '../../controllers/software/software-profile.post.controller'
import { SoftwareProfilePatchController } from '../../controllers/software/software-profile.patch.controller'
import { SoftwareProfileDeleteController } from '../../controllers/software/software-profile.delete.controller'
import { SoftwareProfileApplyController } from '../../controllers/software/software-profile.apply.controller'
import { DeviceSoftwareComplianceGetController } from '../../controllers/software/device-software-compliance.get.controller'

export enum SoftwareDependencies {
	Repository = 'softwareRepository',
	FinderAll = 'softwareFinderAll',
	Finder = 'softwareFinder',
	Creator = 'softwareCreator',
	Updater = 'softwareUpdater',
	Remover = 'softwareRemover',
	GetAllController = 'softwareGetAllController',
	GetController = 'softwareGetController',
	PostController = 'softwarePostController',
	PatchController = 'softwarePatchController',
	DeleteController = 'softwareDeleteController',
	DashboardRepository = 'softwareDashboardRepository',
	Dashboard = 'softwareDashboard',
	DashboardController = 'softwareDashboardGetController',

	LicenseRepository = 'softwareLicenseRepository',
	LicenseFinderAll = 'softwareLicenseFinderAll',
	LicenseFinder = 'softwareLicenseFinder',
	LicenseCreator = 'softwareLicenseCreator',
	LicenseUpdater = 'softwareLicenseUpdater',
	LicenseRemover = 'softwareLicenseRemover',
	LicenseGetAllController = 'softwareLicenseGetAllController',
	LicenseGetController = 'softwareLicenseGetController',
	LicensePostController = 'softwareLicensePostController',
	LicensePatchController = 'softwareLicensePatchController',
	LicenseDeleteController = 'softwareLicenseDeleteController',

	AssignmentRepository = 'softwareAssignmentRepository',
	AssignmentFinderAll = 'softwareAssignmentFinderAll',
	AssignmentFinder = 'softwareAssignmentFinder',
	Assigner = 'softwareAssigner',
	Unassigner = 'softwareUnassigner',
	AssignmentGetAllController = 'softwareAssignmentGetAllController',
	AssignmentGetController = 'softwareAssignmentGetController',
	AssignmentPostController = 'softwareAssignmentPostController',
	AssignmentUnassignController = 'softwareAssignmentUnassignController',
	PendingDevicesFinder = 'pendingSoftwareDevicesFinder',
	PendingDevicesController = 'pendingSoftwareDevicesGetController',

	ProfileRepository = 'softwareProfileRepository',
	ProfileCreator = 'softwareProfileCreator',
	ProfileUpdater = 'softwareProfileUpdater',
	ProfileFinder = 'softwareProfileFinder',
	ProfileFinderAll = 'softwareProfileFinderAll',
	ProfileRemover = 'softwareProfileRemover',
	ProfileApplier = 'softwareProfileApplier',
	DeviceComplianceChecker = 'deviceSoftwareComplianceChecker',
	ProfileGetAllController = 'softwareProfileGetAllController',
	ProfileGetController = 'softwareProfileGetController',
	ProfilePostController = 'softwareProfilePostController',
	ProfilePatchController = 'softwareProfilePatchController',
	ProfileDeleteController = 'softwareProfileDeleteController',
	ProfileApplyController = 'softwareProfileApplyController',
	DeviceComplianceController = 'deviceSoftwareComplianceGetController'
}

export const register = (container: AwilixContainer) => {
	container.register({
		[SoftwareDependencies.Repository]: asClass(SequelizeSoftwareRepository).singleton(),
		[SoftwareDependencies.FinderAll]: asClass(SoftwareFinderAll),
		[SoftwareDependencies.Finder]: asClass(SoftwareFinder),
		[SoftwareDependencies.Creator]: asClass(SoftwareCreator),
		[SoftwareDependencies.Updater]: asClass(SoftwareUpdater),
		[SoftwareDependencies.Remover]: asClass(SoftwareRemover),
		[SoftwareDependencies.GetAllController]: asClass(SoftwareGetAllController),
		[SoftwareDependencies.GetController]: asClass(SoftwareGetController),
		[SoftwareDependencies.PostController]: asClass(SoftwarePostController),
		[SoftwareDependencies.PatchController]: asClass(SoftwarePatchController),
		[SoftwareDependencies.DeleteController]: asClass(SoftwareDeleteController),
		[SoftwareDependencies.DashboardRepository]: asClass(SequelizeSoftwareDashboardRepository).singleton(),
		[SoftwareDependencies.Dashboard]: asClass(SoftwareDashboard),
		[SoftwareDependencies.DashboardController]: asClass(SoftwareDashboardGetController),

		[SoftwareDependencies.LicenseRepository]: asClass(SequelizeSoftwareLicenseRepository).singleton(),
		[SoftwareDependencies.LicenseFinderAll]: asClass(SoftwareLicenseFinderAll),
		[SoftwareDependencies.LicenseFinder]: asClass(SoftwareLicenseFinder),
		[SoftwareDependencies.LicenseCreator]: asClass(SoftwareLicenseCreator),
		[SoftwareDependencies.LicenseUpdater]: asClass(SoftwareLicenseUpdater),
		[SoftwareDependencies.LicenseRemover]: asClass(SoftwareLicenseRemover),
		[SoftwareDependencies.LicenseGetAllController]: asClass(SoftwareLicenseGetAllController),
		[SoftwareDependencies.LicenseGetController]: asClass(SoftwareLicenseGetController),
		[SoftwareDependencies.LicensePostController]: asClass(SoftwareLicensePostController),
		[SoftwareDependencies.LicensePatchController]: asClass(SoftwareLicensePatchController),
		[SoftwareDependencies.LicenseDeleteController]: asClass(SoftwareLicenseDeleteController),

		[SoftwareDependencies.AssignmentRepository]: asClass(SequelizeSoftwareAssignmentRepository).singleton(),
		[SoftwareDependencies.AssignmentFinderAll]: asClass(SoftwareAssignmentFinderAll),
		[SoftwareDependencies.AssignmentFinder]: asClass(SoftwareAssignmentFinder),
		[SoftwareDependencies.Assigner]: asClass(SoftwareAssigner),
		[SoftwareDependencies.Unassigner]: asClass(SoftwareUnassigner),
		[SoftwareDependencies.AssignmentGetAllController]: asClass(SoftwareAssignmentGetAllController),
		[SoftwareDependencies.AssignmentGetController]: asClass(SoftwareAssignmentGetController),
		[SoftwareDependencies.AssignmentPostController]: asClass(SoftwareAssignmentPostController),
		[SoftwareDependencies.AssignmentUnassignController]: asClass(SoftwareAssignmentUnassignController),
		[SoftwareDependencies.PendingDevicesFinder]: asClass(PendingSoftwareDevicesFinder),
		[SoftwareDependencies.PendingDevicesController]: asClass(PendingSoftwareDevicesGetController),

		[SoftwareDependencies.ProfileRepository]: asClass(SequelizeSoftwareProfileRepository).singleton(),
		[SoftwareDependencies.ProfileCreator]: asClass(SoftwareProfileCreator),
		[SoftwareDependencies.ProfileUpdater]: asClass(SoftwareProfileUpdater),
		[SoftwareDependencies.ProfileFinder]: asClass(SoftwareProfileFinder),
		[SoftwareDependencies.ProfileFinderAll]: asClass(SoftwareProfileFinderAll),
		[SoftwareDependencies.ProfileRemover]: asClass(SoftwareProfileRemover),
		[SoftwareDependencies.ProfileApplier]: asClass(SoftwareProfileApplier),
		[SoftwareDependencies.DeviceComplianceChecker]: asClass(DeviceSoftwareComplianceChecker),
		[SoftwareDependencies.ProfileGetAllController]: asClass(SoftwareProfileGetAllController),
		[SoftwareDependencies.ProfileGetController]: asClass(SoftwareProfileGetController),
		[SoftwareDependencies.ProfilePostController]: asClass(SoftwareProfilePostController),
		[SoftwareDependencies.ProfilePatchController]: asClass(SoftwareProfilePatchController),
		[SoftwareDependencies.ProfileDeleteController]: asClass(SoftwareProfileDeleteController),
		[SoftwareDependencies.ProfileApplyController]: asClass(SoftwareProfileApplyController),
		[SoftwareDependencies.DeviceComplianceController]: asClass(DeviceSoftwareComplianceGetController)
	})
}
