import { exportToExcel, sanitizeExcelString } from '../../../src/Contexts/Shared/infrastructure/utils/ExcelExporter'

describe('ExcelExporter (write-excel-file)', () => {
	it('should neutralize potential spreadsheet formula injection prefixes (#10)', () => {
		expect(sanitizeExcelString('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)")
		expect(sanitizeExcelString('+cmd|calc')).toBe("'+cmd|calc")
		expect(sanitizeExcelString('-1+1')).toBe("'-1+1")
		expect(sanitizeExcelString('@HYPERLINK("http://evil")')).toBe('\'@HYPERLINK("http://evil")')
		expect(sanitizeExcelString('\t=1+1')).toBe("'\t=1+1")
		expect(sanitizeExcelString('\r=1+1')).toBe("'\r=1+1")
		expect(sanitizeExcelString('  =1+1')).toBe("'  =1+1")

		expect(sanitizeExcelString('Laptop Dell Latitude')).toBe('Laptop Dell Latitude')
		expect(sanitizeExcelString('')).toBe('')
	})

	it('should generate a valid XLSX buffer when data is empty', async () => {
		const buffer = await exportToExcel([], {
			title: 'Reporte vacío',
			subject: 'Prueba'
		})

		expect(Buffer.isBuffer(buffer)).toBe(true)
		expect(buffer.length).toBeGreaterThan(0)
		// XLSX files are ZIP archives starting with "PK"
		expect(buffer.subarray(0, 2).toString('utf8')).toBe('PK')
	})

	it('should generate a valid XLSX buffer with styled headers and typed cells', async () => {
		const buffer = await exportToExcel(
			[
				{
					Serial: 'SN-001',
					Cantidad: 16,
					Activo: true,
					Fecha: new Date('2026-12-20T00:00:00.000Z'),
					Observacion: null
				},
				{
					Serial: 'SN-002',
					Cantidad: 32,
					Activo: false,
					Fecha: undefined,
					Observacion: 'Equipo en almacén'
				}
			],
			{
				title: 'Reporte de Inventario',
				subject: 'Equipos',
				author: 'Sistema de Inventario'
			}
		)

		expect(Buffer.isBuffer(buffer)).toBe(true)
		expect(buffer.length).toBeGreaterThan(0)
		expect(buffer.subarray(0, 2).toString('utf8')).toBe('PK')
	})
})
