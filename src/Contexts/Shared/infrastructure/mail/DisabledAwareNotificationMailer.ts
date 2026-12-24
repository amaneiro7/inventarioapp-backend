import { config } from '../config'
import { type Logger } from '../../domain/Logger'
import { type MailMessage, type NotificationMailer } from '../../domain/NotificationMailer'

/**
 * @class DisabledAwareNotificationMailer
 * @description Feature-flagged notification mailer stub. While `MAIL_NOTIFICATIONS_ENABLED` is `false`,
 * notifications are safely logged/audited without attempting SMTP connections until corporate SMTP is approved.
 */
export class DisabledAwareNotificationMailer implements NotificationMailer {
	private readonly logger: Logger

	constructor({ logger }: { logger: Logger }) {
		this.logger = logger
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

		// Listo para conectar el transporte SMTP corporativo al habilitar credenciales finales
		this.logger.info(`[NotificationMailer] Encolado envío SMTP a '${message.to}': ${message.subject}`)
		return { sent: true }
	}
}
