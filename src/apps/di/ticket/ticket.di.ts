import { asClass, asFunction, type AwilixContainer } from 'awilix'
import { SequelizeTicketRepository } from '../../../Contexts/Ticket/Ticket/infrastructure/sequelize/SequelizeTicketRepository'
import { LocalTicketAttachmentStorageService } from '../../../Contexts/Ticket/Ticket/infrastructure/LocalTicketAttachmentStorageService'
import { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import { TicketCreator } from '../../../Contexts/Ticket/Ticket/application/TicketCreator'
import { TicketFinder } from '../../../Contexts/Ticket/Ticket/application/TicketFinder'
import { TicketFinderAll } from '../../../Contexts/Ticket/Ticket/application/TicketFinderAll'
import { TicketUpdater } from '../../../Contexts/Ticket/Ticket/application/TicketUpdater'
import { TicketClaimer } from '../../../Contexts/Ticket/Ticket/application/TicketClaimer'
import { TicketAssigner } from '../../../Contexts/Ticket/Ticket/application/TicketAssigner'
import { TicketSlaPauser } from '../../../Contexts/Ticket/Ticket/application/TicketSlaPauser'
import { TicketRedirector } from '../../../Contexts/Ticket/Ticket/application/TicketRedirector'
import { TicketResolver } from '../../../Contexts/Ticket/Ticket/application/TicketResolver'
import { TicketApprover } from '../../../Contexts/Ticket/Ticket/application/TicketApprover'
import { TicketCsatSubmitter } from '../../../Contexts/Ticket/Ticket/application/TicketCsatSubmitter'
import { TicketCommentCreator } from '../../../Contexts/Ticket/Ticket/application/TicketCommentCreator'
import { TicketAttachmentManager } from '../../../Contexts/Ticket/Ticket/application/TicketAttachmentManager'
import { TicketChecklistManager } from '../../../Contexts/Ticket/Ticket/application/TicketChecklistManager'
import { TicketDashboardFinder } from '../../../Contexts/Ticket/Ticket/application/TicketDashboardFinder'
import { TicketCreationContextFinder } from '../../../Contexts/Ticket/Ticket/application/TicketCreationContextFinder'
import { TicketSlaAndAutoCloseJob } from '../../../Contexts/Ticket/Ticket/application/TicketSlaAndAutoCloseJob'
import { TicketKnowledgeSuggestionsFinder } from '../../../Contexts/Ticket/Ticket/application/TicketKnowledgeSuggestionsFinder'
import { TicketGetAllController } from '../../controllers/ticket/ticket.get-all.controller'
import { TicketPostController } from '../../controllers/ticket/ticket.post.controller'
import { TicketGetController } from '../../controllers/ticket/ticket.get.controller'
import { TicketPatchController } from '../../controllers/ticket/ticket.patch.controller'
import { TicketClaimController } from '../../controllers/ticket/ticket.claim.controller'
import { TicketAssignController } from '../../controllers/ticket/ticket.assign.controller'
import { TicketPauseController, TicketResumeController } from '../../controllers/ticket/ticket.sla-pause.controller'
import {
	TicketCancelAndCloneController,
	TicketRedirectController
} from '../../controllers/ticket/ticket.redirect.controller'
import {
	TicketCancelController,
	TicketCloseController,
	TicketReopenController,
	TicketResolveController
} from '../../controllers/ticket/ticket.lifecycle.controller'
import { TicketApproveController, TicketRejectController } from '../../controllers/ticket/ticket.approval.controller'
import { TicketCsatPostController } from '../../controllers/ticket/ticket.csat.post.controller'
import { TicketCommentPostController } from '../../controllers/ticket/ticket.comment.post.controller'
import {
	TicketAttachmentDownloadController,
	TicketAttachmentUploadController
} from '../../controllers/ticket/ticket.attachment.controller'
import { TicketChecklistToggleController } from '../../controllers/ticket/ticket.checklist.patch.controller'
import { TicketDashboardGetController } from '../../controllers/ticket/ticket.dashboard.get.controller'
import { TicketRunSlaJobPostController } from '../../controllers/ticket/ticket.run-sla-job.post.controller'
import {
	TicketLookupDevicesGetController,
	TicketLookupEmployeesGetController,
	TicketLookupLocationsGetController,
	TicketMyAssetsGetController
} from '../../controllers/ticket/ticket.context.controller'
import { TicketSuggestionsGetController } from '../../controllers/ticket/ticket.suggestions.get.controller'

export enum TicketDependencies {
	Repository = 'ticketRepository',
	AttachmentStorage = 'ticketAttachmentStorageService',
	ContextResolver = 'ticketContextResolver',
	Creator = 'ticketCreator',
	Finder = 'ticketFinder',
	FinderAll = 'ticketFinderAll',
	Updater = 'ticketUpdater',
	Claimer = 'ticketClaimer',
	Assigner = 'ticketAssigner',
	SlaPauser = 'ticketSlaPauser',
	Redirector = 'ticketRedirector',
	Resolver = 'ticketResolver',
	Approver = 'ticketApprover',
	CsatSubmitter = 'ticketCsatSubmitter',
	CommentCreator = 'ticketCommentCreator',
	AttachmentManager = 'ticketAttachmentManager',
	ChecklistManager = 'ticketChecklistManager',
	DashboardFinder = 'ticketDashboardFinder',
	CreationContextFinder = 'ticketCreationContextFinder',
	SlaAndAutoCloseJob = 'ticketSlaAndAutoCloseJob',
	KnowledgeSuggestionsFinder = 'ticketKnowledgeSuggestionsFinder',

	GetAllController = 'ticketGetAllController',
	PostController = 'ticketPostController',
	MyAssetsGetController = 'ticketMyAssetsGetController',
	LookupDevicesGetController = 'ticketLookupDevicesGetController',
	LookupEmployeesGetController = 'ticketLookupEmployeesGetController',
	LookupLocationsGetController = 'ticketLookupLocationsGetController',
	DashboardGetController = 'ticketDashboardGetController',
	RunSlaJobPostController = 'ticketRunSlaJobPostController',
	SuggestionsGetController = 'ticketSuggestionsGetController',
	GetController = 'ticketGetController',
	PatchController = 'ticketPatchController',
	ClaimController = 'ticketClaimController',
	AssignController = 'ticketAssignController',
	PauseController = 'ticketPauseController',
	ResumeController = 'ticketResumeController',
	RedirectController = 'ticketRedirectController',
	CancelAndCloneController = 'ticketCancelAndCloneController',
	ResolveController = 'ticketResolveController',
	ReopenController = 'ticketReopenController',
	CloseController = 'ticketCloseController',
	CancelController = 'ticketCancelController',
	ApproveController = 'ticketApproveController',
	RejectController = 'ticketRejectController',
	CsatPostController = 'ticketCsatPostController',
	CommentPostController = 'ticketCommentPostController',
	AttachmentUploadController = 'ticketAttachmentUploadController',
	AttachmentDownloadController = 'ticketAttachmentDownloadController',
	ChecklistToggleController = 'ticketChecklistToggleController'
}

export const register = (container: AwilixContainer) => {
	container.register({
		[TicketDependencies.Repository]: asClass(SequelizeTicketRepository).singleton(),
		[TicketDependencies.AttachmentStorage]: asFunction(() => new LocalTicketAttachmentStorageService()).singleton(),
		[TicketDependencies.ContextResolver]: asClass(TicketContextResolver),
		[TicketDependencies.Creator]: asClass(TicketCreator),
		[TicketDependencies.Finder]: asClass(TicketFinder),
		[TicketDependencies.FinderAll]: asClass(TicketFinderAll),
		[TicketDependencies.Updater]: asClass(TicketUpdater),
		[TicketDependencies.Claimer]: asClass(TicketClaimer),
		[TicketDependencies.Assigner]: asClass(TicketAssigner),
		[TicketDependencies.SlaPauser]: asClass(TicketSlaPauser),
		[TicketDependencies.Redirector]: asClass(TicketRedirector),
		[TicketDependencies.Resolver]: asClass(TicketResolver),
		[TicketDependencies.Approver]: asClass(TicketApprover),
		[TicketDependencies.CsatSubmitter]: asClass(TicketCsatSubmitter),
		[TicketDependencies.CommentCreator]: asClass(TicketCommentCreator),
		[TicketDependencies.AttachmentManager]: asClass(TicketAttachmentManager),
		[TicketDependencies.ChecklistManager]: asClass(TicketChecklistManager),
		[TicketDependencies.DashboardFinder]: asClass(TicketDashboardFinder),
		[TicketDependencies.CreationContextFinder]: asClass(TicketCreationContextFinder),
		[TicketDependencies.SlaAndAutoCloseJob]: asClass(TicketSlaAndAutoCloseJob).singleton(),
		[TicketDependencies.KnowledgeSuggestionsFinder]: asClass(TicketKnowledgeSuggestionsFinder),

		[TicketDependencies.GetAllController]: asClass(TicketGetAllController),
		[TicketDependencies.PostController]: asClass(TicketPostController),
		[TicketDependencies.MyAssetsGetController]: asClass(TicketMyAssetsGetController),
		[TicketDependencies.LookupDevicesGetController]: asClass(TicketLookupDevicesGetController),
		[TicketDependencies.LookupEmployeesGetController]: asClass(TicketLookupEmployeesGetController),
		[TicketDependencies.LookupLocationsGetController]: asClass(TicketLookupLocationsGetController),
		[TicketDependencies.DashboardGetController]: asClass(TicketDashboardGetController),
		[TicketDependencies.RunSlaJobPostController]: asClass(TicketRunSlaJobPostController),
		[TicketDependencies.SuggestionsGetController]: asClass(TicketSuggestionsGetController),
		[TicketDependencies.GetController]: asClass(TicketGetController),
		[TicketDependencies.PatchController]: asClass(TicketPatchController),
		[TicketDependencies.ClaimController]: asClass(TicketClaimController),
		[TicketDependencies.AssignController]: asClass(TicketAssignController),
		[TicketDependencies.PauseController]: asClass(TicketPauseController),
		[TicketDependencies.ResumeController]: asClass(TicketResumeController),
		[TicketDependencies.RedirectController]: asClass(TicketRedirectController),
		[TicketDependencies.CancelAndCloneController]: asClass(TicketCancelAndCloneController),
		[TicketDependencies.ResolveController]: asClass(TicketResolveController),
		[TicketDependencies.ReopenController]: asClass(TicketReopenController),
		[TicketDependencies.CloseController]: asClass(TicketCloseController),
		[TicketDependencies.CancelController]: asClass(TicketCancelController),
		[TicketDependencies.ApproveController]: asClass(TicketApproveController),
		[TicketDependencies.RejectController]: asClass(TicketRejectController),
		[TicketDependencies.CsatPostController]: asClass(TicketCsatPostController),
		[TicketDependencies.CommentPostController]: asClass(TicketCommentPostController),
		[TicketDependencies.AttachmentUploadController]: asClass(TicketAttachmentUploadController),
		[TicketDependencies.AttachmentDownloadController]: asClass(TicketAttachmentDownloadController),
		[TicketDependencies.ChecklistToggleController]: asClass(TicketChecklistToggleController)
	})
}
