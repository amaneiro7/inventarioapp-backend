export interface KnowledgeBaseDashboardTotals {
	totalManuals: number
	publishedManuals: number
	draftManuals: number
	archivedManuals: number
	totalKnownErrors: number
	verifiedKnownErrors: number
	unverifiedKnownErrors: number
	totalOccurrences: number
}

export interface KnowledgeBaseCountItem {
	key: string
	count: number
}

export interface TopRecurringKnownErrorDto {
	id: string
	code: string
	title: string
	severity: string
	status: string
	occurrenceCount: number
}

export interface RecentPublishedManualDto {
	id: string
	title: string
	slug: string
	manualType: string
	format: string
	publishedAt: Date | null
}

export interface KnowledgeBaseDashboardDto {
	totals: KnowledgeBaseDashboardTotals
	manualsByStatus: KnowledgeBaseCountItem[]
	manualsByFormat: KnowledgeBaseCountItem[]
	knownErrorsBySeverity: KnowledgeBaseCountItem[]
	knownErrorsByStatus: KnowledgeBaseCountItem[]
	topRecurringKnownErrors: TopRecurringKnownErrorDto[]
	recentPublishedManuals: RecentPublishedManualDto[]
}
