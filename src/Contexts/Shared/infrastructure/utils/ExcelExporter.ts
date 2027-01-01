import writeXlsxFile, { type Cell, type Row } from 'write-excel-file/universal-single-thread'
import { meta } from 'write-excel-file/features'

export interface ExcelMetadata {
	title: string
	subject: string
	author?: string
}

const FORMULA_PREFIX_REGEX = /^[\s]*[=+\-@\t\r]/

/**
 * Neutralizes spreadsheet formula injection (CSV/XLSX) by prefixing dangerous leading characters with `'`.
 */
export function sanitizeExcelString(value: string): string {
	if (!value) {
		return value
	}
	if (/^[=+\-@\t\r]/.test(value) || FORMULA_PREFIX_REGEX.test(value)) {
		return `'${value}`
	}
	return value
}

function toExcelCell(raw: unknown): Cell {
	if (raw === null || raw === undefined) {
		return null
	}
	if (raw instanceof Date) {
		return Number.isNaN(raw.getTime()) ? null : { type: Date, value: raw, format: 'dd/mm/yyyy' }
	}
	if (typeof raw === 'number') {
		return Number.isFinite(raw) ? { type: Number, value: raw } : null
	}
	if (typeof raw === 'boolean') {
		return { type: Boolean, value: raw }
	}
	if (typeof raw === 'string') {
		return { type: String, value: sanitizeExcelString(raw) }
	}
	return { type: String, value: sanitizeExcelString(String(raw)) }
}

/**
 * @description Helper para exportar conjuntos de datos a un buffer de Excel (XLSX).
 * Centraliza la lógica de formateo, metadatos y estilos de cabecera.
 */
export async function exportToExcel<T extends object>(data: T[], metadata: ExcelMetadata): Promise<Buffer> {
	const documentMeta = meta({
		title: metadata.title,
		subject: metadata.subject,
		creator: metadata.author ?? 'Sistema de Inventario (BNC)',
		created: new Date()
	})

	if (!data.length) {
		const emptySheet: Row[] = [
			[
				{
					type: String,
					value: 'No hay datos para exportar',
					fontWeight: 'bold'
				}
			]
		]
		const arrayBuffer = await writeXlsxFile(
			emptySheet,
			{
				sheet: 'Inventario',
				columns: [{ width: 30 }]
			},
			{ features: [documentMeta] }
		).toArrayBuffer()
		return Buffer.from(arrayBuffer)
	}

	const headers = Object.keys(data[0]) as Array<keyof T>
	const columns = headers.map(header => {
		const headerWidth = String(header).length + 2
		const maxContentWidth = data.reduce(
			(max, row) => Math.max(max, String(row[header] ?? '').length + 2),
			headerWidth
		)
		return { width: maxContentWidth }
	})

	const headerRow: Row = headers.map(header => ({
		type: String,
		value: sanitizeExcelString(String(header)),
		fontWeight: 'bold',
		backgroundColor: '#E8F2FF'
	}))

	const bodyRows: Row[] = data.map(row => headers.map(header => toExcelCell(row[header])))
	const sheetData: Row[] = [headerRow, ...bodyRows]

	const arrayBuffer = await writeXlsxFile(
		sheetData,
		{
			sheet: 'Inventario',
			columns,
			stickyRowsCount: 1
		},
		{ features: [documentMeta] }
	).toArrayBuffer()
	return Buffer.from(arrayBuffer)
}
