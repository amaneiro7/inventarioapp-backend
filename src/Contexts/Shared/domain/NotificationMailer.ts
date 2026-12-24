export interface MailMessage {
	to: string
	subject: string
	text: string
	html?: string
}

/**
 * @interface NotificationMailer
 * @description Outbound notification mail port. Implementations must respect `config.mailNotificationsEnabled`.
 */
export interface NotificationMailer {
	send(message: MailMessage): Promise<{ sent: boolean; reason?: string }>
}
