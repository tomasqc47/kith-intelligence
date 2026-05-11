import { safeString, safeNumber, safeBoolean } from './parse-xlsx.js'
import type {
  RawAssetRow,
  MappedAsset,
  MappedOwner,
  MappedCostCenter,
  MappedDevelopment,
  ImportError,
} from './types.js'

// ─── ENUMS FROM YOUR PRISMA SCHEMA ───────────────────────────────────────────
// These are the valid values Prisma accepts.
// We validate against these before writing anything to the DB.

const VALID_STATES = [
  'LEASED', 'VACANT', 'OCCUPIED', 'BAILMENT', 'CEDED',
  'LITIGATION', 'CONDITIONED', 'CPCV', 'NEW_PROJECT', 'OPEN_SPACE',
] as const

const VALID_PROPERTY_TYPES = [
  'SERVICES', 'COMMERCIAL', 'RESIDENTIAL',
  'INDUSTRIAL_LOGISTICS', 'HOSPITALITY', 'LAND',
] as const

// ─── MAIN MAP FUNCTION ────────────────────────────────────────────────────────
// Takes the raw rows from parse-xlsx.ts and returns four clean arrays
// ready for import-to-db.ts to write to the database.
// Also returns any rows that failed validation in the errors array.

export function mapRows(rawRows: RawAssetRow[]): {
  owners: MappedOwner[]
  costCenters: MappedCostCenter[]
  developments: MappedDevelopment[]
  assets: MappedAsset[]
  errors: ImportError[]
  skipped: number
} {
  const owners = new Map<string, MappedOwner>()
  const costCenters = new Map<string, MappedCostCenter>()
  const developments = new Map<string, MappedDevelopment>()
  const assets: MappedAsset[] = []
  const errors: ImportError[] = []
  let skipped = 0

  rawRows.forEach((row, index) => {
    // Row number shown to the user is 1-based and skips the header row
    const rowNumber = index + 5

    try {
      // ── REQUIRED FIELDS ──────────────────────────────────────────────────
      // If any of these are missing the row is invalid — skip it entirely
      // and record why so the user can fix the source file.

      const moaiCode = safeString(
        // Try common column name variations — we don't know the exact
        // header yet until we see the real file. Add more variants here
        // once you see the actual column names.
        row['Código MOAI'] ??
        row['MOAI Code'] ??
        row['moai_code'] ??
        row['MOAI'] ??
        row['moai_code']
      )

      if (!moaiCode) {
        errors.push({ row: rowNumber, reason: 'Missing MOAI code — row skipped.' })
        skipped++
        return
      }

      const ownerCode = safeString(
        row['Código Proprietário'] ??
        row['Owner Code'] ??
        row['owner_code'] ??
        row['Proprietário'] ??
        row['owners']
      )

      const ownerName = safeString(
        row['Proprietário'] ??
        row['Owner'] ??
        row['owner_name'] ??
        row['Nome Proprietário'] ??
        row['owners']
      )

      if (!ownerCode || !ownerName) {
        errors.push({
          row: rowNumber,
          moaiCode,
          reason: 'Missing owner code or name — row skipped.',
        })
        skipped++
        return
      }

      // ── ASSET CLASS ──────────────────────────────────────────────────────
      const assetClassCode = safeString(
        row['Classe'] ??
        row['Asset Class'] ??
        row['asset_class'] ??
        row['Classe Ativo'] ??
        row['asset_classes']
      ) ?? 'UNKNOWN'

      // ── PROPERTY TYPE ────────────────────────────────────────────────────
      const rawPropertyType = safeString(
        row['Tipo'] ??
        row['Property Type'] ??
        row['Tipo Imóvel'] ??
        row['property_type'] ??
        row['property_type']
      )

      const propertyType = normalisePropertyType(rawPropertyType)

      if (!propertyType) {
        errors.push({
          row: rowNumber,
          moaiCode,
          reason: `Unknown property type "${rawPropertyType}" — row skipped.`,
        })
        skipped++
        return
      }

      // ── STATE ────────────────────────────────────────────────────────────
      const rawState = safeString(
        row['Estado'] ??
        row['State'] ??
        row['Status'] ??
        row['state'] ??
        row['asset_state']
      )

      const state = normaliseState(rawState) ?? 'VACANT'

      // ── OPTIONAL ORGANISATION FIELDS ─────────────────────────────────────
      const costCenterCode = safeString(
        row['cost_centers_code']
      )

      const costCenterName = safeString(
        row['cost_centers'] ??
        costCenterCode // fallback — use code as name if no separate name column
      )

      const developmentName = safeString(
      row['developments']
      )

      // ── LOCATION ─────────────────────────────────────────────────────────
      let latitude: number | undefined
      let longitude: number | undefined

      const latLng = safeString(row['latitude_longitude'])
      if (latLng) {
        const parts = latLng.split(',').map(s => s.trim())
        if (parts.length === 2) {
          latitude  = safeNumber(parts[0])
          longitude = safeNumber(parts[1])
        }
      }
   // ── FINANCIAL ────────────────────────────────────────────────────────
      const grossFloorAreaSqm     = safeNumber(row['gross_floor_area_sqm'])
      const bookValue             = safeNumber(row['book_value'])
      const sellingPrice          = safeNumber(row['selling_price'])
      const taxableValue          = safeNumber(row['taxable_value'])
      const annualImiValue        = safeNumber(row['annual_imi_value'])
      const imiTaxRate            = safeNumber(row['imi_tax_rate'])
      const imiInstallments       = safeNumber(row['imi_installments'])
      const impairments           = safeNumber(row['impairments'])
      const monthlyCondoCost      = safeNumber(row['monthly_condo_cost'])
      const annualMaintenanceCost = safeNumber(row['annual_maintenance_cost'])

      // ── ADDRESS ──────────────────────────────────────────────────────────
      const streetAddress = safeString(row['street_address'])
      const postalCode    = safeString(row['postal_code'])
      const region        = safeString(row['region'])
      const subRegion1    = safeString(row['sub_region_1'])
      const subRegion2    = safeString(row['sub_region_2'])
      const googleMapsUrl = safeString(row['google_maps_url'])
      const country       = safeString(row['country']) ?? 'PT'

      // ── MISC ─────────────────────────────────────────────────────────────
      const propertyTaxRecord  = safeString(row['property_tax_record'])
      const propertyUse        = safeString(row['property_use'])
      const description        = safeString(row['description'])
      const observations       = safeString(row['observations'])
      const financingGuarantee = safeBoolean(row['financing_guarantee'])
      const currency           = safeString(row['currency']) ?? 'EUR'
      const lot                = safeString(row['lot'])
      const floor              = safeString(row['floor'])

      // ── COLLECT UNIQUE OWNERS ─────────────────────────────────────────────
      // Map deduplicates automatically — same code seen twice is ignored.
      if (!owners.has(ownerCode)) {
        owners.set(ownerCode, { code: ownerCode, name: ownerName })
      }

      // ── COLLECT UNIQUE COST CENTERS ──────────────────────────────────────
      if (costCenterCode && costCenterName && !costCenters.has(costCenterCode)) {
        costCenters.set(costCenterCode, {
          code: costCenterCode,
          name: costCenterName,
        })
      }

      // ── COLLECT UNIQUE DEVELOPMENTS ──────────────────────────────────────
      if (developmentName && !developments.has(developmentName)) {
        developments.set(developmentName, {
          name: developmentName,
          ownerCode,
          latitude,
          longitude,
          googleMapsUrl,
        })
      }

      // ── COLLECT ASSET ─────────────────────────────────────────────────────
      assets.push({
        moaiCode,
        assetClassCode,
        propertyType,
        state,
        ownerCode,
        costCenterCode,
        developmentName,
        lot,
        floor,
        streetAddress,
        postalCode,
        country,
        region,
        subRegion1,
        subRegion2,
        latitude,
        longitude,
        googleMapsUrl,
        grossFloorAreaSqm,
        propertyTaxRecord,
        taxableValue,
        annualImiValue,
        imiTaxRate,
        imiInstallments: imiInstallments ? Math.round(imiInstallments) : undefined,
        bookValue,
        sellingPrice,
        impairments,
        monthlyCondoCost,
        annualMaintenanceCost,
        propertyUse,
        description,
        observations,
        financingGuarantee,
        currency,
      })

    } catch (err) {
      // Catch anything unexpected so one bad row never crashes the whole import
      errors.push({
        row: rowNumber,
        reason: `Unexpected error: ${err instanceof Error ? err.message : String(err)}`,
      })
      skipped++
    }
  })

  return {
    owners: Array.from(owners.values()),
    costCenters: Array.from(costCenters.values()),
    developments: Array.from(developments.values()),
    assets,
    errors,
    skipped,
  }
}

// ─── NORMALISERS ──────────────────────────────────────────────────────────────
// These translate whatever string is in the xlsx into the exact enum
// value your Prisma schema expects. Case-insensitive, handles
// Portuguese and English values, handles common variations.

function normaliseState(raw: string | undefined): typeof VALID_STATES[number] | undefined {
  if (!raw) return undefined
  const upper = raw.trim().toUpperCase()

  const map: Record<string, typeof VALID_STATES[number]> = {
    'ARRENDADO':    'LEASED',
    'LEASED':       'LEASED',
    'VAGO':         'VACANT',
    'VACANT':       'VACANT',
    'OCUPADO':      'OCCUPIED',
    'OCCUPIED':     'OCCUPIED',
    'COMODATO':     'BAILMENT',
    'BAILMENT':     'BAILMENT',
    'CEDIDO':       'CEDED',
    'CEDED':        'CEDED',
    'LITIGIOSO':    'LITIGATION',
    'LITIGATION':   'LITIGATION',
    'CONDICIONADO': 'CONDITIONED',
    'CONDITIONED':  'CONDITIONED',
    'CPCV':         'CPCV',
    'NOVO PROJETO': 'NEW_PROJECT',
    'NEW PROJECT':  'NEW_PROJECT',
    'NEW_PROJECT':  'NEW_PROJECT',
    'OPEN SPACE':   'OPEN_SPACE',
    'OPEN_SPACE':   'OPEN_SPACE',
  }

  return map[upper]
}

function normalisePropertyType(raw: string | undefined): typeof VALID_PROPERTY_TYPES[number] | undefined {
  if (!raw) return undefined
  const upper = raw.trim().toUpperCase()

  const map: Record<string, typeof VALID_PROPERTY_TYPES[number]> = {
    'SERVIÇOS':               'SERVICES',
    'SERVICOS':               'SERVICES',
    'SERVICES':               'SERVICES',
    'COMERCIAL':              'COMMERCIAL',
    'COMMERCIAL':             'COMMERCIAL',
    'RESIDENCIAL':            'RESIDENTIAL',
    'RESIDENTIAL':            'RESIDENTIAL',
    'INDUSTRIAL':             'INDUSTRIAL_LOGISTICS',
    'LOGÍSTICA':              'INDUSTRIAL_LOGISTICS',
    'LOGISTICA':              'INDUSTRIAL_LOGISTICS',
    'INDUSTRIAL_LOGISTICS':   'INDUSTRIAL_LOGISTICS',
    'INDUSTRIAL/LOGÍSTICA':   'INDUSTRIAL_LOGISTICS',
    'HOTELARIA':              'HOSPITALITY',
    'HOSPITALITY':            'HOSPITALITY',
    'HOTEL':                  'HOSPITALITY',
    'TERRENO':                'LAND',
    'LAND':                   'LAND',
  }

  return map[upper]
}