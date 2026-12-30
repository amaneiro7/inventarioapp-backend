import { type Router } from 'express'
import { container } from '../../di/container'
import { TicketDependencies } from '../../di/ticket/ticket.di'
import { protectedRoute } from '../../Middleware/protectedRoute'
import { hasAnyPermission, hasPermission } from '../../Middleware/authorization'
import { ticketAttachmentUpload } from '../../Middleware/ticketAttachmentUpload'
import { PERMISSIONS } from '../../../Contexts/Shared/domain/permissions'
import type { TicketGetAllController } from '../../controllers/ticket/ticket.get-all.controller'
import type { TicketPostController } from '../../controllers/ticket/ticket.post.controller'
import type { TicketGetController } from '../../controllers/ticket/ticket.get.controller'
import type { TicketPatchController } from '../../controllers/ticket/ticket.patch.controller'
import type { TicketClaimController } from '../../controllers/ticket/ticket.claim.controller'
import type { TicketAssignController } from '../../controllers/ticket/ticket.assign.controller'
import type {
	TicketPauseController,
	TicketResumeController
} from '../../controllers/ticket/ticket.sla-pause.controller'
import type {
	TicketCancelAndCloneController,
	TicketRedirectController
} from '../../controllers/ticket/ticket.redirect.controller'
import type {
	TicketCancelController,
	TicketCloseController,
	TicketReopenController,
	TicketResolveController
} from '../../controllers/ticket/ticket.lifecycle.controller'
import type {
	TicketApproveController,
	TicketRejectController
} from '../../controllers/ticket/ticket.approval.controller'
import type { TicketCsatPostController } from '../../controllers/ticket/ticket.csat.post.controller'
import type { TicketCommentPostController } from '../../controllers/ticket/ticket.comment.post.controller'
import type {
	TicketAttachmentDownloadController,
	TicketAttachmentUploadController
} from '../../controllers/ticket/ticket.attachment.controller'
import type { TicketChecklistToggleController } from '../../controllers/ticket/ticket.checklist.patch.controller'
import type { TicketDashboardGetController } from '../../controllers/ticket/ticket.dashboard.get.controller'
import type { TicketRunSlaJobPostController } from '../../controllers/ticket/ticket.run-sla-job.post.controller'
import type {
	TicketLookupDevicesGetController,
	TicketLookupEmployeesGetController,
	TicketLookupLocationsGetController,
	TicketMyAssetsGetController
} from '../../controllers/ticket/ticket.context.controller'
import type { TicketSuggestionsGetController } from '../../controllers/ticket/ticket.suggestions.get.controller'

const READ_TICKET_PERMS = [PERMISSIONS.TICKETS.READ_OWN, PERMISSIONS.TICKETS.READ, PERMISSIONS.TICKETS.READ_LIST]

/**
 * @swagger
 * tags:
 *   name: Tickets
 *   description: Operación completa del ciclo de vida de tickets (Portal de Autoservicio y Consola TI/Multi-área)
 */
export const register = (router: Router) => {
	const getAll = container.resolve<TicketGetAllController>(TicketDependencies.GetAllController)
	const post = container.resolve<TicketPostController>(TicketDependencies.PostController)
	const myAssetsGet = container.resolve<TicketMyAssetsGetController>(TicketDependencies.MyAssetsGetController)
	const lookupDevicesGet = container.resolve<TicketLookupDevicesGetController>(
		TicketDependencies.LookupDevicesGetController
	)
	const lookupEmployeesGet = container.resolve<TicketLookupEmployeesGetController>(
		TicketDependencies.LookupEmployeesGetController
	)
	const lookupLocationsGet = container.resolve<TicketLookupLocationsGetController>(
		TicketDependencies.LookupLocationsGetController
	)
	const dashboardGet = container.resolve<TicketDashboardGetController>(TicketDependencies.DashboardGetController)
	const runSlaJobPost = container.resolve<TicketRunSlaJobPostController>(TicketDependencies.RunSlaJobPostController)
	const suggestionsGet = container.resolve<TicketSuggestionsGetController>(
		TicketDependencies.SuggestionsGetController
	)
	const getOne = container.resolve<TicketGetController>(TicketDependencies.GetController)
	const patch = container.resolve<TicketPatchController>(TicketDependencies.PatchController)
	const claim = container.resolve<TicketClaimController>(TicketDependencies.ClaimController)
	const assign = container.resolve<TicketAssignController>(TicketDependencies.AssignController)
	const pause = container.resolve<TicketPauseController>(TicketDependencies.PauseController)
	const resume = container.resolve<TicketResumeController>(TicketDependencies.ResumeController)
	const redirect = container.resolve<TicketRedirectController>(TicketDependencies.RedirectController)
	const cancelAndClone = container.resolve<TicketCancelAndCloneController>(
		TicketDependencies.CancelAndCloneController
	)
	const resolve = container.resolve<TicketResolveController>(TicketDependencies.ResolveController)
	const reopen = container.resolve<TicketReopenController>(TicketDependencies.ReopenController)
	const close = container.resolve<TicketCloseController>(TicketDependencies.CloseController)
	const cancel = container.resolve<TicketCancelController>(TicketDependencies.CancelController)
	const approve = container.resolve<TicketApproveController>(TicketDependencies.ApproveController)
	const reject = container.resolve<TicketRejectController>(TicketDependencies.RejectController)
	const csat = container.resolve<TicketCsatPostController>(TicketDependencies.CsatPostController)
	const commentPost = container.resolve<TicketCommentPostController>(TicketDependencies.CommentPostController)
	const attachmentUpload = container.resolve<TicketAttachmentUploadController>(
		TicketDependencies.AttachmentUploadController
	)
	const attachmentDownload = container.resolve<TicketAttachmentDownloadController>(
		TicketDependencies.AttachmentDownloadController
	)
	const checklistToggle = container.resolve<TicketChecklistToggleController>(
		TicketDependencies.ChecklistToggleController
	)

	/**
	 * @swagger
	 * /tickets:
	 *   get:
	 *     summary: Listar tickets según vista (my, queue, assigned, approvals, all) y filtros
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: query
	 *         name: view
	 *         schema: { type: string, enum: [my, queue, assigned, approvals, all] }
	 *       - in: query
	 *         name: status
	 *         schema: { type: string }
	 *       - in: query
	 *         name: areaId
	 *         schema: { type: string, format: uuid }
	 *       - in: query
	 *         name: categoryId
	 *         schema: { type: string, format: uuid }
	 *       - in: query
	 *         name: priority
	 *         schema: { type: string }
	 *       - in: query
	 *         name: slaStatus
	 *         schema: { type: string }
	 *       - in: query
	 *         name: search
	 *         schema: { type: string }
	 *       - in: query
	 *         name: page
	 *         schema: { type: integer }
	 *       - in: query
	 *         name: pageSize
	 *         schema: { type: integer }
	 *     responses:
	 *       200:
	 *         description: Lista paginada de tickets
	 */
	router.get('/tickets', ...protectedRoute, hasAnyPermission(READ_TICKET_PERMS), getAll.run.bind(getAll))

	/**
	 * @swagger
	 * /tickets:
	 *   post:
	 *     summary: Crear un nuevo ticket desde una plantilla del catálogo
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       201:
	 *         description: Ticket creado con código TK-YYYY-00001 y SLA/aprobación inicial
	 */
	router.post('/tickets', ...protectedRoute, hasPermission(PERMISSIONS.TICKETS.CREATE), post.run.bind(post))

	/**
	 * @swagger
	 * /tickets/context/my-assets:
	 *   get:
	 *     summary: Precargar datos del empleado autenticado, sus equipos asignados y equipos de su ubicación
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Contexto de activos propios para creación de tickets
	 */
	router.get(
		'/tickets/context/my-assets',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.CREATE),
		myAssetsGet.run.bind(myAssetsGet)
	)

	/**
	 * @swagger
	 * /tickets/context/lookup-devices:
	 *   get:
	 *     summary: Buscar equipos de forma segura al crear tickets (acotado para Portal, amplio para Helpdesk/Seguridad)
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: query
	 *         name: search
	 *         schema: { type: string }
	 *       - in: query
	 *         name: employeeId
	 *         schema: { type: string, format: uuid }
	 *       - in: query
	 *         name: locationId
	 *         schema: { type: string, format: uuid }
	 *     responses:
	 *       200:
	 *         description: Lista reducida de equipos compatibles con tickets
	 */
	router.get(
		'/tickets/context/lookup-devices',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.CREATE),
		lookupDevicesGet.run.bind(lookupDevicesGet)
	)

	/**
	 * @swagger
	 * /tickets/context/lookup-employees:
	 *   get:
	 *     summary: Buscar empleados activos para abrir tickets en nombre de terceros
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: query
	 *         name: search
	 *         schema: { type: string }
	 *     responses:
	 *       200:
	 *         description: Lista reducida de empleados activos
	 */
	router.get(
		'/tickets/context/lookup-employees',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.CREATE_ON_BEHALF, PERMISSIONS.TICKETS.READ_LIST]),
		lookupEmployeesGet.run.bind(lookupEmployeesGet)
	)

	/**
	 * @swagger
	 * /tickets/context/lookup-locations:
	 *   get:
	 *     summary: Buscar ubicaciones para selección en creación de tickets
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: query
	 *         name: search
	 *         schema: { type: string }
	 *     responses:
	 *       200:
	 *         description: Lista reducida de ubicaciones
	 */
	router.get(
		'/tickets/context/lookup-locations',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.CREATE),
		lookupLocationsGet.run.bind(lookupLocationsGet)
	)

	/**
	 * @swagger
	 * /tickets/dashboard:
	 *   get:
	 *     summary: Obtener métricas operativas de tickets (SLA, CSAT, FCR, desgloses por área/unidad/plantilla)
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: query
	 *         name: from
	 *         schema: { type: string, format: date-time }
	 *       - in: query
	 *         name: to
	 *         schema: { type: string, format: date-time }
	 *       - in: query
	 *         name: areaId
	 *         schema: { type: string, format: uuid }
	 *       - in: query
	 *         name: assignedUnidadId
	 *         schema: { type: string, format: uuid }
	 *     responses:
	 *       200:
	 *         description: Métricas consolidadas del dashboard de tickets
	 */
	router.get(
		'/tickets/dashboard',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.READ_DASHBOARD),
		dashboardGet.run.bind(dashboardGet)
	)

	/**
	 * @swagger
	 * /tickets/jobs/run-sla-check:
	 *   post:
	 *     summary: Ejecutar manualmente el ciclo de evaluación de SLA y autocierre de tickets resueltos
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Resultado del ciclo de evaluación SLA y autocierre
	 */
	router.post(
		'/tickets/jobs/run-sla-check',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.RUN_JOBS),
		runSlaJobPost.run.bind(runSlaJobPost)
	)

	router.get(
		'/tickets/suggestions',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.CREATE, ...READ_TICKET_PERMS]),
		suggestionsGet.run.bind(suggestionsGet)
	)

	router.get(
		'/tickets/:id/suggestions',
		...protectedRoute,
		hasAnyPermission(READ_TICKET_PERMS),
		suggestionsGet.run.bind(suggestionsGet)
	)

	/**
	 * @swagger
	 * /tickets/{id}:
	 *   get:
	 *     summary: Obtener detalle completo del ticket (oculta notas internas sin permiso)
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     parameters:
	 *       - in: path
	 *         name: id
	 *         required: true
	 *         schema: { type: string, format: uuid }
	 *     responses:
	 *       200:
	 *         description: Detalle completo del ticket
	 */
	router.get('/tickets/:id', ...protectedRoute, hasAnyPermission(READ_TICKET_PERMS), getOne.run.bind(getOne))

	/**
	 * @swagger
	 * /tickets/{id}:
	 *   patch:
	 *     summary: Actualizar campos editables de un ticket
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket actualizado
	 */
	router.patch(
		'/tickets/:id',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.UPDATE, PERMISSIONS.TICKETS.CREATE]),
		patch.run.bind(patch)
	)

	/**
	 * @swagger
	 * /tickets/{id}/claim:
	 *   post:
	 *     summary: Tomar (autoasignar) un ticket de la cola (aplica regla FCR por plantilla)
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket tomado en progreso
	 */
	router.post(
		'/tickets/:id/claim',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.CLAIM),
		claim.run.bind(claim)
	)

	/**
	 * @swagger
	 * /tickets/{id}/assign:
	 *   post:
	 *     summary: Asignar un ticket a un especialista y/o unidad
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket asignado
	 */
	router.post(
		'/tickets/:id/assign',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.ASSIGN),
		assign.run.bind(assign)
	)

	/**
	 * @swagger
	 * /tickets/{id}/pause:
	 *   post:
	 *     summary: Pausar ticket en espera del usuario y detener reloj SLA
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket pausado
	 */
	router.post(
		'/tickets/:id/pause',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.RESOLVE, PERMISSIONS.TICKETS.ASSIGN]),
		pause.run.bind(pause)
	)

	/**
	 * @swagger
	 * /tickets/{id}/resume:
	 *   post:
	 *     summary: Reanudar ticket desde espera del usuario desplazando SLA
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket reanudado
	 */
	router.post(
		'/tickets/:id/resume',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.RESOLVE, PERMISSIONS.TICKETS.ASSIGN, PERMISSIONS.TICKETS.READ_OWN]),
		resume.run.bind(resume)
	)

	/**
	 * @swagger
	 * /tickets/{id}/redirect:
	 *   post:
	 *     summary: Redirigir ticket in-place a otra plantilla/unidad manteniendo el código TK-...
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket redirigido
	 */
	router.post(
		'/tickets/:id/redirect',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.REDIRECT),
		redirect.run.bind(redirect)
	)

	/**
	 * @swagger
	 * /tickets/{id}/cancel-and-clone:
	 *   post:
	 *     summary: Anular ticket original y crear uno nuevo vinculado vía parentTicketId
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       201:
	 *         description: Ticket anulado y nuevo ticket clonado
	 */
	router.post(
		'/tickets/:id/cancel-and-clone',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.REDIRECT, PERMISSIONS.TICKETS.CANCEL]),
		cancelAndClone.run.bind(cancelAndClone)
	)

	/**
	 * @swagger
	 * /tickets/{id}/resolve:
	 *   post:
	 *     summary: Resolver ticket y programar autocierre (+3 días hábiles) y expiración CSAT (+5 días hábiles)
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket resuelto
	 */
	router.post(
		'/tickets/:id/resolve',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.RESOLVE),
		resolve.run.bind(resolve)
	)

	/**
	 * @swagger
	 * /tickets/{id}/reopen:
	 *   post:
	 *     summary: Reabrir ticket resuelto
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket reabierto
	 */
	router.post(
		'/tickets/:id/reopen',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.RESOLVE, PERMISSIONS.TICKETS.ASSIGN, PERMISSIONS.TICKETS.READ_OWN]),
		reopen.run.bind(reopen)
	)

	/**
	 * @swagger
	 * /tickets/{id}/close:
	 *   post:
	 *     summary: Cerrar ticket resuelto
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket cerrado
	 */
	router.post(
		'/tickets/:id/close',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.CLOSE, PERMISSIONS.TICKETS.READ_OWN]),
		close.run.bind(close)
	)

	/**
	 * @swagger
	 * /tickets/{id}/cancel:
	 *   post:
	 *     summary: Cancelar ticket indicando motivo
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket cancelado
	 */
	router.post(
		'/tickets/:id/cancel',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.CANCEL, PERMISSIONS.TICKETS.READ_OWN]),
		cancel.run.bind(cancel)
	)

	/**
	 * @swagger
	 * /tickets/{id}/approve:
	 *   post:
	 *     summary: Aprobar solicitud pendiente de aprobación e iniciar reloj SLA
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket aprobado
	 */
	router.post(
		'/tickets/:id/approve',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.APPROVE),
		approve.run.bind(approve)
	)

	/**
	 * @swagger
	 * /tickets/{id}/reject:
	 *   post:
	 *     summary: Rechazar solicitud pendiente de aprobación
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ticket rechazado y cancelado
	 */
	router.post(
		'/tickets/:id/reject',
		...protectedRoute,
		hasPermission(PERMISSIONS.TICKETS.APPROVE),
		reject.run.bind(reject)
	)

	/**
	 * @swagger
	 * /tickets/{id}/csat:
	 *   post:
	 *     summary: Registrar calificación CSAT (1 a 5) antes de su vencimiento
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Calificación CSAT registrada
	 */
	router.post(
		'/tickets/:id/csat',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.READ_OWN, PERMISSIONS.TICKETS.READ]),
		csat.run.bind(csat)
	)

	/**
	 * @swagger
	 * /tickets/{id}/comments:
	 *   post:
	 *     summary: Agregar comentario público o nota interna (requiere tickets:comment-internal)
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       201:
	 *         description: Comentario registrado
	 */
	router.post(
		'/tickets/:id/comments',
		...protectedRoute,
		hasAnyPermission([
			PERMISSIONS.TICKETS.READ_OWN,
			PERMISSIONS.TICKETS.UPDATE,
			PERMISSIONS.TICKETS.COMMENT_INTERNAL
		]),
		commentPost.run.bind(commentPost)
	)

	/**
	 * @swagger
	 * /tickets/{id}/attachments:
	 *   post:
	 *     summary: Subir archivo adjunto (JPG, PNG, WebP o PDF hasta 10 MB con validación magic bytes)
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       201:
	 *         description: Adjunto cargado
	 */
	router.post(
		'/tickets/:id/attachments',
		...protectedRoute,
		hasAnyPermission(READ_TICKET_PERMS),
		ticketAttachmentUpload('file'),
		attachmentUpload.run.bind(attachmentUpload)
	)

	/**
	 * @swagger
	 * /tickets/{id}/attachments/{attachmentId}/download:
	 *   get:
	 *     summary: Descargar archivo adjunto del ticket
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Binario del archivo adjunto
	 */
	router.get(
		'/tickets/:id/attachments/:attachmentId/download',
		...protectedRoute,
		hasAnyPermission(READ_TICKET_PERMS),
		attachmentDownload.run.bind(attachmentDownload)
	)

	/**
	 * @swagger
	 * /tickets/{id}/checklist/{itemId}:
	 *   patch:
	 *     summary: Marcar o desmarcar un ítem del checklist del ticket
	 *     tags: [Tickets]
	 *     security:
	 *       - bearerAuth: []
	 *     responses:
	 *       200:
	 *         description: Ítem de checklist actualizado
	 */
	router.patch(
		'/tickets/:id/checklist/:itemId',
		...protectedRoute,
		hasAnyPermission([PERMISSIONS.TICKETS.RESOLVE, PERMISSIONS.TICKETS.ASSIGN]),
		checklistToggle.run.bind(checklistToggle)
	)
}
