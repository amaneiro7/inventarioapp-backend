import { SettingsFinder } from '../../../src/Contexts/AppSettings/application/SettingsFinder'
import { SettingsUpdater } from '../../../src/Contexts/AppSettings/application/SettingsUpdater'
import { SettingDoesNotExistError } from '../../../src/Contexts/AppSettings/domain/errors/SettingsDoesNotExistError'
import { type SettingsRepository } from '../../../src/Contexts/AppSettings/domain/repository/SettingsRepository'
import { type EventBus } from '../../../src/Contexts/Shared/domain/event/EventBus'

describe('AppSettings (SettingsFinder & SettingsUpdater)', () => {
	let settingsRepository: jest.Mocked<SettingsRepository>
	let eventBus: jest.Mocked<EventBus>
	let finder: SettingsFinder
	let updater: SettingsUpdater

	beforeEach(() => {
		settingsRepository = {
			search: jest.fn(),
			save: jest.fn(),
			searchAll: jest.fn()
		} as unknown as jest.Mocked<SettingsRepository>
		eventBus = { publish: jest.fn(), addSubscribers: jest.fn() } as unknown as jest.Mocked<EventBus>

		finder = new SettingsFinder({ settingsRepository })
		updater = new SettingsUpdater({ settingsRepository, eventBus })
	})

	it('should parse boolean, number, json, and array values via SettingsFinder', async () => {
		settingsRepository.search.mockResolvedValueOnce({ key: 'FLAG', value: 'true', description: '' } as never)
		expect(await finder.findAsBoolean({ key: 'FLAG', fallback: false })).toBe(true)

		settingsRepository.search.mockResolvedValueOnce({ key: 'MAX', value: '15', description: '' } as never)
		expect(await finder.findAsNumber({ key: 'MAX', fallback: 5 })).toBe(15)

		settingsRepository.search.mockResolvedValueOnce({
			key: 'DOMAINS',
			value: '["bnc.com","corp.bnc.com"]',
			description: ''
		} as never)
		expect(await finder.findAsJson<string[]>({ key: 'DOMAINS', fallback: [] })).toEqual(['bnc.com', 'corp.bnc.com'])

		settingsRepository.search.mockResolvedValueOnce({
			key: 'LIST',
			value: "['a.com', 'b.com']",
			description: ''
		} as never)
		expect(await finder.findAsArray({ key: 'LIST', fallback: [] })).toEqual(['a.com', 'b.com'])
	})

	it('should return fallbacks when setting does not exist or throws SettingDoesNotExistError on run()', async () => {
		settingsRepository.search.mockResolvedValue(null)

		await expect(finder.run({ key: 'MISSING' })).rejects.toThrow(SettingDoesNotExistError)
		expect(await finder.findAsNumber({ key: 'MISSING', fallback: 42 })).toBe(42)
		expect(await finder.findAsBoolean({ key: 'MISSING', fallback: true })).toBe(true)
	})

	it('should update an existing setting and publish events', async () => {
		settingsRepository.search.mockResolvedValue({
			key: 'LOCKOUT_MINUTES',
			value: '15',
			type: 'number',
			group: 'security',
			description: 'Minutos de bloqueo',
			name: 'Lockout Minutes',
			isEditable: true,
			isProtected: false
		} as never)

		await updater.run({ key: 'LOCKOUT_MINUTES', value: '30' })

		expect(settingsRepository.save).toHaveBeenCalledWith(
			expect.objectContaining({
				key: 'LOCKOUT_MINUTES',
				value: '30'
			})
		)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it('should throw SettingDoesNotExistError when updating a nonexistent setting', async () => {
		settingsRepository.search.mockResolvedValue(null)

		await expect(updater.run({ key: 'UNKNOWN', value: '10' })).rejects.toThrow(SettingDoesNotExistError)
		expect(settingsRepository.save).not.toHaveBeenCalled()
	})
})
