import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from 'node:crypto'
import { config } from '../../../Shared/infrastructure/config'

const ENCRYPTED_PREFIX = 'enc:v1:'
const ALGORITHM = 'aes-256-gcm'
const IV_LENGTH = 12
const KEY_INFO = Buffer.from('inventario-todo-private-aes256gcm-v1', 'utf8')

/**
 * @class TodoEncryptionService
 * @description Encrypts and decrypts private To-Do content using AES-256-GCM with per-user derived keys (HKDF-SHA256).
 */
export class TodoEncryptionService {
	private deriveUserKey(ownerUserId: string): Buffer {
		const master = Buffer.from(config.todoEncryptionKey, 'utf8')
		const salt = Buffer.from(ownerUserId, 'utf8')
		return Buffer.from(hkdfSync('sha256', master, salt, KEY_INFO, 32))
	}

	isEncrypted(value: string): boolean {
		return value.startsWith(ENCRYPTED_PREFIX)
	}

	encrypt(plainText: string, ownerUserId: string): string {
		if (this.isEncrypted(plainText)) {
			return plainText
		}
		const key = this.deriveUserKey(ownerUserId)
		const iv = randomBytes(IV_LENGTH)
		const cipher = createCipheriv(ALGORITHM, key, iv)
		const encrypted = Buffer.concat([cipher.update(plainText, 'utf8'), cipher.final()])
		const tag = cipher.getAuthTag()
		return `${ENCRYPTED_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`
	}

	decrypt(cipherText: string, ownerUserId: string): string {
		if (!this.isEncrypted(cipherText)) {
			return cipherText
		}
		const raw = cipherText.slice(ENCRYPTED_PREFIX.length)
		const [ivB64, tagB64, payloadB64] = raw.split(':')
		if (!ivB64 || !tagB64 || !payloadB64) {
			return cipherText
		}
		const key = this.deriveUserKey(ownerUserId)
		const iv = Buffer.from(ivB64, 'base64')
		const tag = Buffer.from(tagB64, 'base64')
		const payload = Buffer.from(payloadB64, 'base64')
		const decipher = createDecipheriv(ALGORITHM, key, iv)
		decipher.setAuthTag(tag)
		const decrypted = Buffer.concat([decipher.update(payload), decipher.final()])
		return decrypted.toString('utf8')
	}
}
