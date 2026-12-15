import { BrandCreator } from '../../../../src/Contexts/Brand/application/BrandCreator'
import { type BrandRepository } from '../../../../src/Contexts/Brand/domain/repository/BrandRepository'
import { type CategoryRepository } from '../../../../src/Contexts/Category/Category/domain/repository/CategoryRepository'
import { type EventBus } from '../../../../src/Contexts/Shared/domain/event/EventBus'
import { BrandAlreadyExistError } from '../../../../src/Contexts/Brand/domain/errors/BrandAlreadyExistError'
import { CategoryDoesNotExistError } from '../../../../src/Contexts/Category/Category/domain/errors/CategoryDoesNotExistError'

describe('BrandCreator', () => {
	let brandRepository: jest.Mocked<BrandRepository>
	let categoryRepository: jest.Mocked<CategoryRepository>
	let eventBus: jest.Mocked<EventBus>
	let brandCreator: BrandCreator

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
		brandCreator = new BrandCreator({ brandRepository, categoryRepository, eventBus })
	})

	it('should create a brand successfully with categories', async () => {
		const brandParams = {
			name: 'Test Brand',
			categories: ['category-id-1', 'category-id-2']
		}

		brandRepository.findByName.mockResolvedValue(null)
		categoryRepository.findByIds.mockResolvedValue([
			{ id: 'category-id-1', name: 'Category 1' },
			{ id: 'category-id-2', name: 'Category 2' }
		] as never)

		await brandCreator.run(brandParams)

		expect(brandRepository.findByName).toHaveBeenCalledWith(brandParams.name)
		expect(categoryRepository.findByIds).toHaveBeenCalledWith(['category-id-1', 'category-id-2'])
		expect(brandRepository.save).toHaveBeenCalledTimes(1)
		const savedBrand = brandRepository.save.mock.calls[0][0]
		expect(savedBrand.name).toBe(brandParams.name)
		expect(savedBrand.categories).toEqual(expect.arrayContaining(brandParams.categories))
		expect(savedBrand.id).toBeDefined()
		expect(eventBus.publish).toHaveBeenCalledTimes(1)
	})

	it('should create a brand successfully without categories', async () => {
		const brandParams = {
			name: 'Another Brand',
			categories: []
		}

		brandRepository.findByName.mockResolvedValue(null)

		await brandCreator.run(brandParams)

		expect(brandRepository.findByName).toHaveBeenCalledWith(brandParams.name)
		expect(categoryRepository.findByIds).not.toHaveBeenCalled()
		expect(brandRepository.save).toHaveBeenCalledTimes(1)
		const savedBrand = brandRepository.save.mock.calls[0][0]
		expect(savedBrand.name).toBe(brandParams.name)
		expect(savedBrand.categories).toEqual([])
	})

	it('should throw BrandAlreadyExistError if brand name already exists', async () => {
		const brandParams = {
			name: 'Existing Brand',
			categories: []
		}

		brandRepository.findByName.mockResolvedValue({
			id: 'existing-id',
			name: brandParams.name,
			categories: []
		} as never)

		await expect(brandCreator.run(brandParams)).rejects.toThrow(BrandAlreadyExistError)
		expect(brandRepository.save).not.toHaveBeenCalled()
		expect(eventBus.publish).not.toHaveBeenCalled()
	})

	it('should throw CategoryDoesNotExistError if a category does not exist', async () => {
		const brandParams = {
			name: 'Brand with Invalid Category',
			categories: ['valid-category-id', 'invalid-category-id']
		}

		brandRepository.findByName.mockResolvedValue(null)
		categoryRepository.findByIds.mockResolvedValue([{ id: 'valid-category-id', name: 'Valid Category' }] as never)

		await expect(brandCreator.run(brandParams)).rejects.toThrow(CategoryDoesNotExistError)
		expect(categoryRepository.findByIds).toHaveBeenCalledWith(['valid-category-id', 'invalid-category-id'])
		expect(brandRepository.save).not.toHaveBeenCalled()
	})

	it('should handle duplicate categories gracefully', async () => {
		const brandParams = {
			name: 'Brand with Duplicate Categories',
			categories: ['category-id-1', 'category-id-2', 'category-id-1']
		}

		brandRepository.findByName.mockResolvedValue(null)
		categoryRepository.findByIds.mockResolvedValue([
			{ id: 'category-id-1', name: 'Category 1' },
			{ id: 'category-id-2', name: 'Category 2' }
		] as never)

		await brandCreator.run(brandParams)

		expect(categoryRepository.findByIds).toHaveBeenCalledWith(['category-id-1', 'category-id-2'])
		expect(brandRepository.save).toHaveBeenCalledTimes(1)
		const savedBrand = brandRepository.save.mock.calls[0][0]
		expect(savedBrand.categories).toEqual(expect.arrayContaining(['category-id-1', 'category-id-2']))
		expect(savedBrand.categories).toHaveLength(2)
	})
})
