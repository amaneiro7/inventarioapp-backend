import { BrandFinder } from '../../../../src/Contexts/Brand/application/BrandFinder'
import { type BrandRepository } from '../../../../src/Contexts/Brand/domain/repository/BrandRepository'
import { BrandDoesNotExistError } from '../../../../src/Contexts/Brand/domain/errors/BrandDoesNotExistError'
import { BrandId } from '../../../../src/Contexts/Brand/domain/valueObject/BrandId'

describe('BrandFinder', () => {
	let brandRepository: jest.Mocked<BrandRepository>
	let brandFinder: BrandFinder

	beforeEach(() => {
		brandRepository = {
			save: jest.fn(),
			searchAll: jest.fn(),
			findById: jest.fn(),
			findByIds: jest.fn(),
			findByName: jest.fn(),
			remove: jest.fn()
		} as unknown as jest.Mocked<BrandRepository>
		brandFinder = new BrandFinder({ brandRepository })
	})

	it('should find an existing brand successfully', async () => {
		const brandId = BrandId.random().value
		const mockBrand = {
			id: brandId,
			name: 'Test Brand',
			categories: []
		}
		brandRepository.findById.mockResolvedValue(mockBrand as never)

		const foundBrand = await brandFinder.run({ id: brandId })

		expect(brandRepository.findById).toHaveBeenCalledWith(brandId)
		expect(foundBrand).toEqual(mockBrand)
	})

	it('should throw BrandDoesNotExistError if brand is not found', async () => {
		const brandId = BrandId.random().value
		brandRepository.findById.mockResolvedValue(null)

		await expect(brandFinder.run({ id: brandId })).rejects.toThrow(BrandDoesNotExistError)
		expect(brandRepository.findById).toHaveBeenCalledWith(brandId)
	})

	it('should throw InvalidArgumentError for an invalid UUID', async () => {
		const invalidId = 'invalid-uuid'

		await expect(brandFinder.run({ id: invalidId })).rejects.toThrow(`<${invalidId}> is not valid <BrandId>`)
		expect(brandRepository.findById).not.toHaveBeenCalled()
	})
})
