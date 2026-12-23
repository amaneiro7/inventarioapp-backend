export abstract class TotalChangeLastThreMonthsByCategoryRepository {
	abstract run({
		months,
		allowedCategoryIds
	}: {
		months?: number
		allowedCategoryIds?: string[] | null
	}): Promise<{ name: string }[]>
}
