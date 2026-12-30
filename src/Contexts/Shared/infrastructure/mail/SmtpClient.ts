import net from 'node:net'
import tls from 'node:tls'
import { type MailMessage } from '../../domain/NotificationMailer'

export interface SmtpOptions {
	host: string
	port: number
	secure: boolean
	user?: string
	password?: string
	fromEmail: string
	timeoutMs?: number
}

interface SmtpResponse {
	code: number
	message: string
}

/**
 * @class SmtpClient
 * @description Cliente SMTP ligero sin dependencias externas (soporta SMTP plano, STARTTLS y TLS implícito).
 */
export class SmtpClient {
	async sendMail(options: SmtpOptions, message: MailMessage): Promise<void> {
		const timeoutMs = options.timeoutMs ?? 10000
		let socket: net.Socket | tls.TLSSocket = options.secure
			? tls.connect({ host: options.host, port: options.port, rejectUnauthorized: false })
			: net.createConnection({ host: options.host, port: options.port })

		socket.setTimeout(timeoutMs)

		const readResponse = (): Promise<SmtpResponse> =>
			new Promise((resolve, reject) => {
				let buffer = ''
				const onData = (chunk: Buffer) => {
					buffer += chunk.toString('utf8')
					const lines = buffer.split(/\r?\n/).filter(Boolean)
					const lastLine = lines[lines.length - 1]
					if (lastLine && /^\d{3}\s/.test(lastLine)) {
						cleanup()
						resolve({ code: Number(lastLine.slice(0, 3)), message: buffer.trim() })
					}
				}
				const onError = (err: Error) => {
					cleanup()
					reject(err)
				}
				const onTimeout = () => {
					cleanup()
					reject(new Error(`SMTP timeout (${timeoutMs}ms)`))
				}
				const cleanup = () => {
					socket.off('data', onData)
					socket.off('error', onError)
					socket.off('timeout', onTimeout)
				}
				socket.on('data', onData)
				socket.on('error', onError)
				socket.on('timeout', onTimeout)
			})

		const sendCommand = async (cmd: string, expectedCodes: number[]): Promise<SmtpResponse> => {
			socket.write(`${cmd}\r\n`)
			const res = await readResponse()
			if (!expectedCodes.includes(res.code)) {
				throw new Error(`SMTP error on "${cmd.split(' ')[0]}": ${res.code} ${res.message}`)
			}
			return res
		}

		try {
			const greeting = await readResponse()
			if (greeting.code !== 220) {
				throw new Error(`SMTP greeting failed: ${greeting.code} ${greeting.message}`)
			}

			const ehloRes = await sendCommand(`EHLO ${options.host}`, [250])

			if (!options.secure && ehloRes.message.toUpperCase().includes('STARTTLS')) {
				await sendCommand('STARTTLS', [220])
				socket = await new Promise<tls.TLSSocket>((resolve, reject) => {
					const tlsSocket = tls.connect({ socket, host: options.host, rejectUnauthorized: false }, () =>
						resolve(tlsSocket)
					)
					tlsSocket.once('error', reject)
				})
				socket.setTimeout(timeoutMs)
				await sendCommand(`EHLO ${options.host}`, [250])
			}

			if (options.user && options.password) {
				await sendCommand('AUTH LOGIN', [334])
				await sendCommand(Buffer.from(options.user).toString('base64'), [334])
				await sendCommand(Buffer.from(options.password).toString('base64'), [235])
			}

			const from = options.fromEmail || options.user || 'no-reply@localhost'
			await sendCommand(`MAIL FROM:<${from}>`, [250])
			await sendCommand(`RCPT TO:<${message.to}>`, [250, 251])
			await sendCommand('DATA', [354])

			const bodyContent = message.html ?? message.text
			const contentType = message.html ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8'
			const rawEmail = [
				`From: <${from}>`,
				`To: <${message.to}>`,
				`Subject: ${message.subject}`,
				'MIME-Version: 1.0',
				`Content-Type: ${contentType}`,
				'',
				bodyContent.replace(/^\./gm, '..'),
				'.'
			].join('\r\n')

			await sendCommand(rawEmail, [250])
			await sendCommand('QUIT', [221]).catch(() => undefined)
		} finally {
			socket.destroy()
		}
	}
}
