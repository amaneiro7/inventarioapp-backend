const {
	extractAgencyCode,
	parseBncAgenciesFromHtml,
	matchDbLocationsWithBnc
} = require('../../../scripts/locations/bnc-agency-matcher')

describe('bnc-agency-matcher', () => {
	it('extracts base numeric code and optional letter suffix', () => {
		expect(extractAgencyCode('Agencia (067) Cagua Súper Líder')).toEqual({
			rawCode: '067',
			baseCode: '67',
			suffix: ''
		})
		expect(extractAgencyCode('Agencia (125C) Hospital Universitario')).toEqual({
			rawCode: '125C',
			baseCode: '125',
			suffix: 'C'
		})
		expect(extractAgencyCode('Agencia (125B) Maracaibo 5 De Julio (Taquilla interna)')).toEqual({
			rawCode: '125B',
			baseCode: '125',
			suffix: 'B'
		})
		expect(extractAgencyCode('Los Robles')).toBeNull()
	})

	it('parses HTML-encoded JSON array trimming CRLF and whitespace in coordinates', () => {
		const sample = [
			{
				idOffice: 1,
				idCode: '059',
				Name: 'Av. Victoria\r\n',
				Address: 'Av. Presidente Medina\r\nCaracas.',
				Estado: 'Distrito Capital',
				CityName: 'Caracas',
				LatitudeMap: ' 10.486435 ',
				LongitudeMap: '-66.909302'
			},
			{
				idOffice: 2,
				idCode: '999',
				Name: 'Sin coords',
				Address: 'N/A',
				LatitudeMap: '0',
				LongitudeMap: '0'
			}
		]
		const encoded = JSON.stringify(sample).replace(/"/g, '&quot;')
		const html = `<div>[${encoded.slice(1, -1)}]</div>`

		const parsed = parseBncAgenciesFromHtml(html)
		expect(parsed).toHaveLength(1)
		expect(parsed[0]).toEqual(
			expect.objectContaining({
				idCode: '59',
				name: 'Av. Victoria',
				address: 'Av. Presidente Medina Caracas.',
				latitude: 10.486435,
				longitude: -66.909302
			})
		)
	})

	it('maps alias 542 -> 222, disambiguates duplicate code 125, ignores non-agencies, and reports ambiguous ties', () => {
		const bncAgencies = [
			{
				idOffice: 556,
				idCode: '125',
				name: 'Maracaibo 5 De Julio',
				address: 'Av 5 de Julio',
				latitude: 10.66,
				longitude: -71.61
			},
			{
				idOffice: 580,
				idCode: '125',
				name: 'Taquilla Hospital Universitario de Maracaibo',
				address: 'Hospital Universitario',
				latitude: 10.67,
				longitude: -71.63
			},
			{
				idOffice: 400,
				idCode: '222',
				name: 'La Asuncion',
				address: 'Edif. Gobernación del Estado Nueva Esparta',
				latitude: 11.0270552,
				longitude: -63.8621231
			},
			{
				idOffice: 10,
				idCode: '11',
				name: 'La Candelaria Casabera',
				address: 'Dir A',
				latitude: 10.5,
				longitude: -66.9
			},
			{
				idOffice: 11,
				idCode: '11',
				name: 'Taquilla Hosp. Ortopédico Infantil',
				address: 'Dir B',
				latitude: 10.51,
				longitude: -66.91
			}
		]

		const dbLocations = [
			{
				locationId: 'loc-125b',
				locationName: 'Agencia (125B) Maracaibo 5 De Julio (Taquilla interna)',
				typeOfSiteId: '2',
				locationStatusId: '1',
				siteId: 'site-125b',
				siteName: 'Maracaibo 5 De Julio',
				address: 'Old',
				latitude: null,
				longitude: null
			},
			{
				locationId: 'loc-125c',
				locationName: 'Agencia (125C) Hospital Universitario',
				typeOfSiteId: '2',
				locationStatusId: '1',
				siteId: 'site-125c',
				siteName: 'Hospitral Universitario',
				address: 'Old',
				latitude: null,
				longitude: null
			},
			{
				locationId: 'loc-542',
				locationName: 'Agencia (542) Taquilla Gobernación Estado Nueva Esparta',
				typeOfSiteId: '2',
				locationStatusId: '1',
				siteId: 'site-542',
				siteName: '(542) Taquilla Gobernación Estado Nueva Esparta',
				address: 'Old',
				latitude: null,
				longitude: null
			},
			{
				locationId: 'loc-11-amb',
				locationName: 'Agencia (011) Sede Sin Pista',
				typeOfSiteId: '2',
				locationStatusId: '1',
				siteId: 'site-11',
				siteName: 'Sede Sin Pista',
				address: 'Old',
				latitude: null,
				longitude: null
			},
			{
				locationId: 'loc-010',
				locationName: 'Agencia (010) Traki San Martín',
				typeOfSiteId: '2',
				locationStatusId: '1',
				siteId: 'site-010',
				siteName: 'Traki San Martín',
				address: 'Old',
				latitude: null,
				longitude: null
			},
			{
				locationId: 'loc-adm',
				locationName: 'Sede Administrativa Los Robles',
				typeOfSiteId: '1',
				locationStatusId: '1',
				siteId: 'site-adm',
				siteName: 'Los Robles',
				address: 'Old',
				latitude: null,
				longitude: null
			},
			{
				locationId: 'loc-alm',
				locationName: 'Almacén Central',
				typeOfSiteId: '3',
				locationStatusId: '1',
				siteId: 'site-alm',
				siteName: 'Almacén',
				address: 'Old',
				latitude: null,
				longitude: null
			}
		]

		const result = matchDbLocationsWithBnc({ dbLocations, bncAgencies })

		expect(result.skippedNonAgency).toHaveLength(2)
		expect(result.matched).toHaveLength(3)
		expect(result.matched.find(m => m.db.locationId === 'loc-125b')?.agency.name).toBe('Maracaibo 5 De Julio')
		expect(result.matched.find(m => m.db.locationId === 'loc-125c')?.agency.name).toBe(
			'Taquilla Hospital Universitario de Maracaibo'
		)
		expect(result.matched.find(m => m.db.locationId === 'loc-542')?.agency.idCode).toBe('222')
		expect(result.matched.find(m => m.db.locationId === 'loc-542')?.matchType).toBe('alias')
		expect(result.needsReview).toHaveLength(1)
		expect(result.needsReview[0].db.locationId).toBe('loc-11-amb')
		expect(result.missingOperative).toHaveLength(1)
		expect(result.missingOperative[0].locationId).toBe('loc-010')
	})
})
