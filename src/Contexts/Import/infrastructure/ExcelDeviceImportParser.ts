import readXlsxFile, { type Row } from 'read-excel-file/node'
import { InvalidArgumentError } from '../../Shared/domain/errors/ApiError'
import type {
	ErrorsSheetSampleRow,
	ErrorsSheetSummary,
	ParsedImportWorkbook,
	RawExcelDeviceRow
} from '../domain/DeviceImportTypes'

export const MAX_IMPORT_ROWS = 2000

const HEADER_ALIASES: Record<keyof Omit<RawExcelDeviceRow, 'rowNumber'>, string[]> = {
	usuario: ['usuario', 'user', 'username'],
	ubicacion: ['ubicacion', 'location', 'agencia', 'sede'],
	nombreEquipo: ['nombreequipo', 'computername', 'hostname', 'equipo', 'nombre'],
	sistemaOperativo: ['sistemaoperativo', 'so', 'os', 'operatingsystem'],
	versionSo: ['versionso', 'osversion', 'version', 'build'],
	arquitectura: ['arquitectura', 'arq', 'architecture', 'bits'],
	ipAddress: ['ipaddress', 'ip', 'direccionip'],
	fabricante: ['fabricante', 'marca', 'brand', 'manufacturer'],
	tipo: ['tipo', 'type', 'categoria', 'category'],
	ram: ['ram', 'ramtotal', 'memoriaram'],
	ramModulos: ['rammodulos', 'modulosram', 'rammodules', 'modulos'],
	ramTipo: ['ramtipo', 'tiporam', 'ramtype'],
	hddPrincipal: ['hddprincipal', 'hdd', 'discoprincipal', 'disco'],
	hddRestante: ['hddrestante', 'hddfree', 'discorestante'],
	serial: ['serial', 'serialnumber', 'nroserial'],
	modelo: ['modelo', 'model'],
	procesador: ['procesador', 'processor', 'cpu']
}

function normalizeHeader(value: unknown): string {
	return String(value ?? '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '')
}

function cellToString(value: unknown): string | null {
	if (value === null || value === undefined) return null
	const text = String(value).trim()
	return text.length > 0 ? text : null
}

function cellToNumber(value: unknown): number | null {
	if (value === null || value === undefined || String(value).trim() === '') return null
	const num = Number(value)
	return Number.isFinite(num) ? num : null
}

function resolveColumnMap(headers: Row): Partial<Record<keyof Omit<RawExcelDeviceRow, 'rowNumber'>, number>> {
	const normalizedHeaders = headers.map(normalizeHeader)
	const map: Partial<Record<keyof Omit<RawExcelDeviceRow, 'rowNumber'>, number>> = {}

	for (const [field, aliases] of Object.entries(HEADER_ALIASES) as Array<
		[keyof Omit<RawExcelDeviceRow, 'rowNumber'>, string[]]
	>) {
		const idx = normalizedHeaders.findIndex(header => aliases.includes(header))
		if (idx !== -1) {
			map[field] = idx
		}
	}

	return map
}

function parseErrorsSheet(data: Row[]): ErrorsSheetSummary | null {
	if (data.length <= 1) return null
	const headers = data[0].map(normalizeHeader)
	const ipIdx = headers.findIndex(h => h === 'ip' || h === 'ipaddress')
	const nameIdx = headers.findIndex(h => h === 'nombre' || h === 'nombreequipo' || h === 'hostname')
	const errorIdx = headers.findIndex(h => h === 'error' || h === 'mensaje' || h === 'reason')

	const byErrorType: Record<string, number> = {}
	const sample: ErrorsSheetSampleRow[] = []
	let totalRows = 0

	for (let i = 1; i < data.length; i++) {
		const row = data[i]
		const ip = ipIdx !== -1 ? cellToString(row[ipIdx]) : null
		const nombre = nameIdx !== -1 ? cellToString(row[nameIdx]) : null
		const error = errorIdx !== -1 ? cellToString(row[errorIdx]) : null
		if (!ip && !nombre && !error) continue

		totalRows += 1
		const key = error ?? 'Sin detalle'
		byErrorType[key] = (byErrorType[key] ?? 0) + 1
		if (sample.length < 20) {
			sample.push({ ip, nombre, error })
		}
	}

	if (totalRows === 0) return null
	return { totalRows, byErrorType, sample }
}

export class ExcelDeviceImportParser {
	async parse(fileBuffer: Buffer): Promise<ParsedImportWorkbook> {
		if (!fileBuffer || fileBuffer.length === 0) {
			throw new InvalidArgumentError('El archivo Excel está vacío.')
		}

		const sheets = await readXlsxFile(fileBuffer)
		if (!Array.isArray(sheets) || sheets.length === 0) {
			throw new InvalidArgumentError('El archivo Excel no contiene hojas.')
		}

		const dataSheet = sheets.find(s => normalizeHeader(s.sheet) === 'data') ?? sheets[0]
		const errorsSheetObj = sheets.find(s => normalizeHeader(s.sheet) === 'errores')

		const dataRows = dataSheet.data
		if (!dataRows || dataRows.length < 2) {
			throw new InvalidArgumentError(`La hoja "${dataSheet.sheet}" no contiene registros para importar.`)
		}

		const colMap = resolveColumnMap(dataRows[0])
		if (colMap.serial === undefined && colMap.nombreEquipo === undefined) {
			throw new InvalidArgumentError(
				'El archivo Excel debe incluir al menos la columna "Serial" o "Nombre_Equipo".'
			)
		}

		const rows: RawExcelDeviceRow[] = []
		for (let i = 1; i < dataRows.length; i++) {
			const row = dataRows[i]
			const hasAnyValue = row.some(cell => cell !== null && cell !== undefined && String(cell).trim() !== '')
			if (!hasAnyValue) continue

			rows.push({
				rowNumber: i + 1,
				usuario: colMap.usuario !== undefined ? cellToString(row[colMap.usuario]) : null,
				ubicacion: colMap.ubicacion !== undefined ? cellToString(row[colMap.ubicacion]) : null,
				nombreEquipo: colMap.nombreEquipo !== undefined ? cellToString(row[colMap.nombreEquipo]) : null,
				sistemaOperativo:
					colMap.sistemaOperativo !== undefined ? cellToString(row[colMap.sistemaOperativo]) : null,
				versionSo: colMap.versionSo !== undefined ? cellToString(row[colMap.versionSo]) : null,
				arquitectura: colMap.arquitectura !== undefined ? cellToString(row[colMap.arquitectura]) : null,
				ipAddress: colMap.ipAddress !== undefined ? cellToString(row[colMap.ipAddress]) : null,
				fabricante: colMap.fabricante !== undefined ? cellToString(row[colMap.fabricante]) : null,
				tipo: colMap.tipo !== undefined ? cellToString(row[colMap.tipo]) : null,
				ram: colMap.ram !== undefined ? cellToNumber(row[colMap.ram]) : null,
				ramModulos: colMap.ramModulos !== undefined ? cellToString(row[colMap.ramModulos]) : null,
				ramTipo: colMap.ramTipo !== undefined ? cellToString(row[colMap.ramTipo]) : null,
				hddPrincipal: colMap.hddPrincipal !== undefined ? cellToNumber(row[colMap.hddPrincipal]) : null,
				hddRestante: colMap.hddRestante !== undefined ? cellToNumber(row[colMap.hddRestante]) : null,
				serial: colMap.serial !== undefined ? cellToString(row[colMap.serial]) : null,
				modelo: colMap.modelo !== undefined ? cellToString(row[colMap.modelo]) : null,
				procesador: colMap.procesador !== undefined ? cellToString(row[colMap.procesador]) : null
			})
		}

		if (rows.length > MAX_IMPORT_ROWS) {
			throw new InvalidArgumentError(
				`El archivo contiene ${rows.length} filas, superando el límite máximo de ${MAX_IMPORT_ROWS} registros por importación.`
			)
		}

		return {
			sheetName: dataSheet.sheet,
			rows,
			errorsSheet: errorsSheetObj ? parseErrorsSheet(errorsSheetObj.data) : null
		}
	}
}
