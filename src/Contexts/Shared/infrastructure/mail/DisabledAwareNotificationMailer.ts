import { config } from '../config'
import { type Logger } from '../../domain/Logger'
import { type MailMessage, type NotificationMailer } from '../../domain/NotificationMailer'
import { SmtpClient } from './SmtpClient'

/**
 * @class DisabledAwareNotificationMailer
 * @description Feature-flagged notification mailer. While `MAIL_NOTIFICATIONS_ENABLED` is `false`,
 * notifications are safely logged without attempting SMTP connections. When enabled and `SMTP_HOST`
 * is configured, delivers email through `SmtpClient`.
 */
export class DisabledAwareNotificationMailer implements NotificationMailer {
	private readonly logger: Logger
	private readonly smtpClient: SmtpClient

	constructor({ logger, smtpClient = new SmtpClient() }: { logger: Logger; smtpClient?: SmtpClient }) {
		this.logger = logger
		this.smtpClient = smtpClient
	}

	async send(message: MailMessage): Promise<{ sent: boolean; reason?: string }> {
		if (!config.mailNotificationsEnabled) {
			this.logger.info(
				`[NotificationMailer] Correo omitido (MAIL_NOTIFICATIONS_ENABLED=false) para '${message.to}': ${message.subject}`
			)
			return { sent: false, reason: 'MAIL_NOTIFICATIONS_DISABLED' }
		}

		if (!config.smtpHost) {
			this.logger.info(
				`[NotificationMailer] Correo omitido (SMTP_HOST no configurado) para '${message.to}': ${message.subject}`
			)
			return { sent: false, reason: 'SMTP_HOST_NOT_CONFIGURED' }
		}

		try {
			await this.smtpClient.sendMail(
				{
					host: config.smtpHost,
					port: config.smtpPort,
					secure: config.smtpSecure,
					user: config.smtpEmail || undefined,
					password: config.smtpPassword || undefined,
					fromEmail: config.smtpEmail || 'no-reply@inventario.local'
				},
				message
			)
			this.logger.info(`[NotificationMailer] Correo enviado vía SMTP a '${message.to}': ${message.subject}`)
			return { sent: true }
		} catch (error) {
			const errorMsg = error instanceof Error ? error.message : String(error)
			this.logger.error(`[NotificationMailer] Error enviando correo a '${message.to}': ${errorMsg}`)
			return { sent: false, reason: 'SMTP_SEND_ERROR' }
		}
	}
}
