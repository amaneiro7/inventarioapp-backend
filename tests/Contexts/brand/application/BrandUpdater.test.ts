import { BrandUpdater } from '../../../../src/Contexts/Brand/application/BrandUpdater'
import { type BrandRepository } from '../../../../src/Contexts/Brand/domain/repository/BrandRepository'
import { type CategoryRepository } from '../../../../src/Contexts/Category/Category/domain/repository/CategoryRepository'
import { type EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'
import { BrandDoesNotExistError } from '../../../../src/Contexts/Brand/domain/errors/BrandDoesNotExistError'
import { BrandAlreadyExistError } from '../../../../src/Contexts/Brand/domain/errors/BrandAlreadyExistError'
import { CategoryDoesNotExistError } from '../../../../src/Contexts/Category/Category/domain/errors/CategoryDoesNotExistError'
import { BrandId } from '../../../../src/Contexts/Brand/domain/valueObject/BrandId'

describe('BrandUpdater', () => {
	let brandRepository: jest.Mocked<BrandRepository>
	let categoryRepository: jest.Mocked<CategoryRepository>
	let eventBus: jest.Mocked<EventBus>
	let brandUpdater: BrandUpdater

	beforeEach(() => {
		brandRepository = {
			save: jest.fn(),
			searchAll: jest.fn(),
			findById: jest.fn(),
			findByIds: jest.fn(),
			findByName: jest.fn(),
			remove: jest.fn()
		} as unknown as jest.Mocked<BrandRepository>
		categoryRepository = {
			searchAll: jest.fn(),
			findById: jest.fn(),
			findByIds: jest.fn(),
			findByName: jest.fn()
		} as unknown as jest.Mocked<CategoryRepository>
		eventBus = {
			publish: jest.fn(),
			addSubscribers: jest.fn()
		} as unknown as jest.Mocked<EventBus>
		brandUpdater = new BrandUpdater({ brandRepository, categoryRepository, eventBus })
	})

	it("should update a brand's name successfully", async () => {
		const brandId = BrandId.random().value
		const existingBrand = {
			id: brandId,
			name: 'Old Name',
			categories: []
		}
		const newName = 'New Name'

		brandRepository.findById.mockResolvedValue(existingBrand as never)
		brandRepository.findByName.mockResolvedValue(null)

		await brandUpdater.run({ id: brandId, params: { name: newName } })

		expect(brandRepository.findById).toHaveBeenCalledWith(brandId)
		expect(brandRepository.save).toHaveBeenCalledTimes(1)
		expect(brandRepository.save.mock.calls[0][0].name).toBe(newName)
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it("should update a brand's categories successfully", async () => {
		const brandId = BrandId.random().value
		const existingBrand = {
			id: brandId,
			name: 'Test Brand',
			categories: []
		}
		const newCategories = ['cat-id-1', 'cat-id-2']

		brandRepository.findById.mockResolvedValue(existingBrand as never)
		categoryRepository.findByIds.mockResolvedValue([{ id: 'cat-id-1' }, { id: 'cat-id-2' }] as never)

		await brandUpdater.run({ id: brandId, params: { categories: newCategories } })

		expect(brandRepository.findById).toHaveBeenCalledWith(brandId)
		expect(categoryRepository.findByIds).toHaveBeenCalledWith(newCategories)
		expect(brandRepository.save).toHaveBeenCalledTimes(1)
		expect(brandRepository.save.mock.calls[0][0].categories).toEqual(expect.arrayContaining(newCategories))
	})

	it('should update both name and categories successfully', async () => {
		const brandId = BrandId.random().value
		const existingBrand = {
			id: brandId,
			name: 'Old Name',
			categories: []
		}
		const newName = 'New Name'
		const newCategories = ['cat-id-1']

		brandRepository.findById.mockResolvedValue(existingBrand as never)
		brandRepository.findByName.mockResolvedValue(null)
		categoryRepository.findByIds.mockResolvedValue([{ id: 'cat-id-1' }] as never)

		await brandUpdater.run({ id: brandId, params: { name: newName, categories: newCategories } })

		expect(brandRepository.findById).toHaveBeenCalledWith(brandId)
		expect(brandRepository.save).toHaveBeenCalledTimes(1)
		const savedBrand = brandRepository.save.mock.calls[0][0]
		expect(savedBrand.name).toBe(newName)
		expect(savedBrand.categories).toEqual(expect.arrayContaining(newCategories))
	})

	it('should throw BrandDoesNotExistError if brand to update does not exist', async () => {
		const brandId = BrandId.random().value
		brandRepository.findById.mockResolvedValue(null)

		await expect(brandUpdater.run({ id: brandId, params: { name: 'Any' } })).rejects.toThrow(BrandDoesNotExistError)
		expect(brandRepository.findById).toHaveBeenCalledWith(brandId)
		expect(brandRepository.save).not.toHaveBeenCalled()
	})

	it('should throw BrandAlreadyExistError if new name conflicts with another brand', async () => {
		const brandId = BrandId.random().value
		const existingBrand = {
			id: brandId,
			name: 'Old Name',
			categories: []
		}
		const newName = 'Conflicting Name'

		brandRepository.findById.mockResolvedValue(existingBrand as never)
		brandRepository.findByName.mockResolvedValue({
			id: BrandId.random().value,
			name: newName,
			categories: []
		} as never)

		await expect(brandUpdater.run({ id: brandId, params: { name: newName } })).rejects.toThrow(
			BrandAlreadyExistError
		)
		expect(brandRepository.save).not.toHaveBeenCalled()
	})

	it('should throw CategoryDoesNotExistError if a new category does not exist', async () => {
		const brandId = BrandId.random().value
		const existingBrand = {
			id: brandId,
			name: 'Test Brand',
			categories: []
		}
		const newCategories = ['valid-cat', 'invalid-cat']

		brandRepository.findById.mockResolvedValue(existingBrand as never)
		categoryRepository.findByIds.mockResolvedValue([{ id: 'valid-cat' }] as never)

		await expect(brandUpdater.run({ id: brandId, params: { categories: newCategories } })).rejects.toThrow(
			CategoryDoesNotExistError
		)
		expect(brandRepository.save).not.toHaveBeenCalled()
	})

	it('should not save if no changes are made', async () => {
		const brandId = BrandId.random().value
		const existingBrand = {
			id: brandId,
			name: 'Same Name',
			categories: []
		}

		brandRepository.findById.mockResolvedValue(existingBrand as never)

		await brandUpdater.run({ id: brandId, params: { name: 'Same Name' } })

		expect(brandRepository.save).not.toHaveBeenCalled()
		expect(eventBus.publish).not.toHaveBeenCalled()
	})
})
