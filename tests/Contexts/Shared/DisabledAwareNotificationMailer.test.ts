import { config } from '../../../src/Contexts/Shared/infrastructure/config'
import { DisabledAwareNotificationMailer } from '../../../src/Contexts/Shared/infrastructure/mail/DisabledAwareNotificationMailer'
import { type SmtpClient } from '../../../src/Contexts/Shared/infrastructure/mail/SmtpClient'
import { type Logger } from '../../../src/Contexts/Shared/domain/Logger'

describe('DisabledAwareNotificationMailer', () => {
	const createLogger = (): jest.Mocked<Logger> => ({
		info: jest.fn(),
		error: jest.fn(),
		debug: jest.fn()
	})

	afterEach(() => {
		config.mailNotificationsEnabled = false
		config.smtpHost = ''
	})

	it('should skip SMTP when MAIL_NOTIFICATIONS_ENABLED is false', async () => {
		config.mailNotificationsEnabled = false
		const smtpClient = { sendMail: jest.fn() } as unknown as SmtpClient
		const mailer = new DisabledAwareNotificationMailer({ logger: createLogger(), smtpClient })

		const res = await mailer.send({ to: 'user@corp.bnc.com', subject: 'Test', text: 'Body' })

		expect(res).toEqual({ sent: false, reason: 'MAIL_NOTIFICATIONS_DISABLED' })
		expect(smtpClient.sendMail).not.toHaveBeenCalled()
	})

	it('should skip SMTP when SMTP_HOST is missing', async () => {
		config.mailNotificationsEnabled = true
		config.smtpHost = ''
		const smtpClient = { sendMail: jest.fn() } as unknown as SmtpClient
		const mailer = new DisabledAwareNotificationMailer({ logger: createLogger(), smtpClient })

		const res = await mailer.send({ to: 'user@corp.bnc.com', subject: 'Test', text: 'Body' })

		expect(res).toEqual({ sent: false, reason: 'SMTP_HOST_NOT_CONFIGURED' })
		expect(smtpClient.sendMail).not.toHaveBeenCalled()
	})

	it('should send via SmtpClient when enabled and SMTP_HOST is configured', async () => {
		config.mailNotificationsEnabled = true
		config.smtpHost = 'smtp.corp.bnc.com'
		config.smtpPort = 587
		config.smtpSecure = false
		const smtpClient = { sendMail: jest.fn().mockResolvedValue(undefined) } as unknown as SmtpClient
		const mailer = new DisabledAwareNotificationMailer({ logger: createLogger(), smtpClient })

		const res = await mailer.send({ to: 'user@corp.bnc.com', subject: 'Ticket #1', text: 'Asignado' })

		expect(res).toEqual({ sent: true })
		expect(smtpClient.sendMail).toHaveBeenCalledTimes(1)
	})
})
