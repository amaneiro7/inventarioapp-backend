import { asClass, asFunction, type AwilixContainer } from 'awilix'
import { SequelizeTicketRepository } from '../../../Contexts/Ticket/Ticket/infrastructure/sequelize/SequelizeTicketRepository'
import { LocalTicketAttachmentStorageService } from '../../../Contexts/Ticket/Ticket/infrastructure/LocalTicketAttachmentStorageService'
import { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import { TicketService } from '../../../Contexts/Ticket/Ticket/application/TicketService'
import {
	TicketApproveController,
	TicketAssignController,
	TicketAttachmentDownloadController,
	TicketAttachmentUploadController,
	TicketCancelAndCloneController,
	TicketCancelController,
	TicketChecklistToggleController,
	TicketClaimController,
	TicketCloseController,
	TicketCommentPostController,
	TicketCsatPostController,
	TicketGetAllController,
	TicketGetController,
	TicketPatchController,
	TicketPauseController,
	TicketPostController,
	TicketRedirectController,
	TicketRejectController,
	TicketReopenController,
	TicketResolveController,
	TicketResumeController
} from '../../controllers/ticket/ticket.controllers'

export enum TicketDependencies {
	Repository = 'ticketRepository',
	AttachmentStorage = 'ticketAttachmentStorageService',
	ContextResolver = 'ticketContextResolver',
	Service = 'ticketService',
	GetAllController = 'ticketGetAllController',
	PostController = 'ticketPostController',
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
		[TicketDependencies.Service]: asClass(TicketService),
		[TicketDependencies.GetAllController]: asClass(TicketGetAllController),
		[TicketDependencies.PostController]: asClass(TicketPostController),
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
