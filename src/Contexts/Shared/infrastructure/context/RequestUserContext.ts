import { AsyncLocalStorage } from 'node:async_hooks'

const userContextStorage = new AsyncLocalStorage<string>()

/**
 * @description Holds the authenticated user ID for the current async execution flow (HTTP request)
 * so domain events published inside use cases can automatically carry audit attribution.
 */
export const RequestUserContext = {
	run<T>(userId: string, fn: () => T): T {
		return userContextStorage.run(userId, fn)
	},

	getUserId(): string | null {
		return userContextStorage.getStore() ?? null
	}
}
