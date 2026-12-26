import type { NextFunction, Request, Response } from 'express'
import httpStatus from '../../../Contexts/Shared/infrastructure/utils/http-status'
import { InvalidArgumentError } from '../../../Contexts/Shared/domain/errors/ApiError'
import type { JwtPayloadUser } from '../../../Contexts/Auth/domain/service/GenerateToken'
import type { TicketContextResolver } from '../../../Contexts/Ticket/Ticket/application/TicketContextResolver'
import type { TicketService } from '../../../Contexts/Ticket/Ticket/application/TicketService'
import type { TicketDashboardService } from '../../../Contexts/Ticket/Ticket/application/TicketDashboardService'
import type { TicketSlaAndAutoCloseJob } from '../../../Contexts/Ticket/Ticket/application/TicketSlaAndAutoCloseJob'
import type { Controller } from '../controller'

interface TicketControllerDeps {
	ticketContextResolver: TicketContextResolver
	ticketService: TicketService
}

abstract class BaseTicketController implements Controller {
	protected readonly ticketContextResolver: TicketContextResolver
	protected readonly ticketService: TicketService

	constructor({ ticketContextResolver, ticketService }: TicketControllerDeps) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketService = ticketService
	}

	protected async resolveActor(req: Request) {
		return this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
	}

	abstract run(req: Request, res: Response, next: NextFunction): Promise<void>
}

export class TicketGetAllController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const q = req.query as Record<string, string | undefined>
			const result = await this.ticketService.list(actor, {
				view: q.view,
				status: q.status,
				areaId: q.areaId,
				categoryId: q.categoryId,
				priority: q.priority,
				slaStatus: q.slaStatus,
				assignedUnidadId: q.assignedUnidadId,
				assignedToUserId: q.assignedToUserId,
				search: q.search,
				page: q.page ? Number(q.page) : undefined,
				pageSize: q.pageSize ? Number(q.pageSize) : undefined
			})
			res.status(httpStatus[200].statusCode).json(result)
		} catch (error) {
			next(error)
		}
	}
}

export class TicketPostController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.create(actor, req.body)
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketGetController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.getDetail(actor, String(req.params.id))
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketPatchController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.update(actor, String(req.params.id), req.body)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketClaimController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.claim(actor, String(req.params.id), req.body?.version)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketAssignController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.assign(actor, String(req.params.id), {
				assignedToUserId: req.body?.assignedToUserId ?? null,
				assignedUnidadId: req.body?.assignedUnidadId,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketPauseController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.pause(actor, String(req.params.id), {
				reason: req.body?.reason,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketResumeController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.resume(actor, String(req.params.id), {
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketRedirectController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.redirect(actor, String(req.params.id), req.body)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCancelAndCloneController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.cancelAndClone(actor, String(req.params.id), req.body)
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketResolveController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.resolve(actor, String(req.params.id), {
				resolutionSummary: req.body?.resolutionSummary,
				knownErrorId: req.body?.knownErrorId,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketReopenController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.reopen(actor, String(req.params.id), {
				reason: req.body?.reason,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCloseController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.close(actor, String(req.params.id), {
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCancelController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.cancel(actor, String(req.params.id), {
				reason: req.body?.reason,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketApproveController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.approve(actor, String(req.params.id), {
				comment: req.body?.comment,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketRejectController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.reject(actor, String(req.params.id), {
				comment: req.body?.comment,
				version: req.body?.version
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCsatPostController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.submitCsat(actor, String(req.params.id), {
				rating: Number(req.body?.rating),
				comment: req.body?.comment
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketCommentPostController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.addComment(actor, String(req.params.id), {
				body: req.body?.body,
				isInternal: req.body?.isInternal
			})
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketAttachmentUploadController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			if (!req.file) {
				throw new InvalidArgumentError('Debe adjuntar un archivo en el campo "file".')
			}
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.uploadAttachment(actor, String(req.params.id), {
				buffer: req.file.buffer,
				originalName: req.file.originalname,
				commentId: req.body?.commentId ?? null
			})
			res.status(httpStatus[201].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketAttachmentDownloadController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const { attachment, buffer } = await this.ticketService.downloadAttachment(
				actor,
				String(req.params.id),
				String(req.params.attachmentId)
			)
			const safeFilename = attachment.originalName.replace(/["\r\n]/g, '_')
			res.setHeader('Content-Type', attachment.mimeType)
			res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`)
			res.setHeader('X-Content-Type-Options', 'nosniff')
			res.status(httpStatus[200].statusCode).send(buffer)
		} catch (error) {
			next(error)
		}
	}
}

export class TicketChecklistToggleController extends BaseTicketController {
	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.resolveActor(req)
			const data = await this.ticketService.toggleChecklistItem(
				actor,
				String(req.params.id),
				String(req.params.itemId),
				Boolean(req.body?.isCompleted)
			)
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketDashboardGetController implements Controller {
	private readonly ticketContextResolver: TicketContextResolver
	private readonly ticketDashboardService: TicketDashboardService

	constructor({
		ticketContextResolver,
		ticketDashboardService
	}: {
		ticketContextResolver: TicketContextResolver
		ticketDashboardService: TicketDashboardService
	}) {
		this.ticketContextResolver = ticketContextResolver
		this.ticketDashboardService = ticketDashboardService
	}

	async run(req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const actor = await this.ticketContextResolver.resolve(req.user as JwtPayloadUser)
			const q = req.query as Record<string, string | undefined>
			const data = await this.ticketDashboardService.getMetrics(actor, {
				from: q.from,
				to: q.to,
				areaId: q.areaId,
				assignedUnidadId: q.assignedUnidadId
			})
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}

export class TicketRunSlaJobPostController implements Controller {
	private readonly ticketSlaAndAutoCloseJob: TicketSlaAndAutoCloseJob

	constructor({ ticketSlaAndAutoCloseJob }: { ticketSlaAndAutoCloseJob: TicketSlaAndAutoCloseJob }) {
		this.ticketSlaAndAutoCloseJob = ticketSlaAndAutoCloseJob
	}

	async run(_req: Request, res: Response, next: NextFunction): Promise<void> {
		try {
			const data = await this.ticketSlaAndAutoCloseJob.runOnce()
			res.status(httpStatus[200].statusCode).json({ data })
		} catch (error) {
			next(error)
		}
	}
}
