import type { FindOptions } from 'sequelize'
import { DeviceModel } from '../../../../Device/infrastructure/sequelize/schema/DeviceSchema'
import type { RawBrandCountData, AggregatedBrandData } from './types'
import type { ResponseDB } from '../../../../../Shared/domain/ResponseType'

/**
 * @function fetchAndAggregateBrandData
 * @description Fetches and aggregates device data by brand, with optional filtering by location.
 * @param {criteria} Criteria - The main category to filter (e.g., COMPUTER).
 * @returns {Promise<AggregatedBrandData[]>} A promise that resolves to the aggregated brand data.
 */
export async function fetchAndAggregateBrandData(options: FindOptions): Promise<ResponseDB<AggregatedBrandData>> {
	const { count, rows } = await DeviceModel.findAndCountAll(options)
	// Sequelize devuelve GroupedCountResultItem[] cuando options.group está presente
	const total = Array.isArray(count) ? count.length : count

	return {
		total,
		data: transformBrandData(rows as unknown as RawBrandCountData[])
	}
}

/**
 * @function transformBrandData
 * @description Transforms raw brand data into a structured format for the dashboard.
 * @param {RawBrandCountData[]} rawData - The raw data from the database.
 * @returns {AggregatedBrandData[]} The transformed and sorted brand data.
 */
function transformBrandData(rawData: RawBrandCountData[]): AggregatedBrandData[] {
	const brandMap = new Map<string, AggregatedBrandData>()

	for (const item of rawData) {
		const { brandName, modelName, typeOfSiteName, categoryName, count } = item
		const countAsNumber = Number(count)

		// Ensure brand entry exists
		if (!brandMap.has(brandName)) {
			brandMap.set(brandName, { name: brandName, count: 0, model: [] })
		}
		const brandEntry = brandMap.get(brandName)!
		brandEntry.count += countAsNumber

		// Find or create model entry
		let modelEntry = brandEntry.model.find(m => m.name === modelName)
		if (!modelEntry) {
			modelEntry = { name: modelName, category: categoryName, count: 0, typeOfSite: [] }
			brandEntry.model.push(modelEntry)
		}
		modelEntry.count += countAsNumber

		// Find or create typeOfSite entry
		const existingTypeOfSite = modelEntry.typeOfSite.find(ts => ts.name === typeOfSiteName)
		if (existingTypeOfSite) {
			existingTypeOfSite.count += countAsNumber
		} else {
			modelEntry.typeOfSite.push({ name: typeOfSiteName, count: countAsNumber })
		}
	}

	// Convert map to array
	const transformedData = Array.from(brandMap.values())
	return transformedData
}
