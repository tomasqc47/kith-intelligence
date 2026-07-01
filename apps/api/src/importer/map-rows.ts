import { safeString, safeNumber, safeBoolean, safeDate, safeKey} from './parse-xlsx.js'
import type {
  RawAssetRow,
  MappedAsset,
  MappedOwner,
  MappedCostCenter,
  MappedAssetOwner,
  MappedDevelopment,
  MappedCondominium,
  MappedCondoAsset,
  MappedAssetAppraisal,
  MappedEnergyCertificate,
  MappedAssetDocument,
  MappedAssetAmenity,
  MappedTenant,
  MappedLease,
  MappedLeaseAsset,
  MappedRentBilling,
  ImportError,
  MappedLeaseAssetBaseRent
} from './types.js'





// ─── ENUMS ────────────────────────────────────────────────────────────────────

const VALID_STATES = [
  'LEASED', 'VACANT', 'OCCUPIED', 'BAILMENT', 'CEDED',
  'LITIGATION', 'CONDITIONED', 'CPCV', 'NEW_PROJECT', 'OPEN_SPACE',
] as const

const VALID_PROPERTY_TYPES = [
  'SERVICES', 'COMMERCIAL', 'RESIDENTIAL',
  'INDUSTRIAL_LOGISTICS', 'HOSPITALITY', 'LAND',
] as const

// Document columns: xlsx key → AssetDocumentType enum value
const ASSET_DOC_COLUMNS: Record<string, string> = {
  crp:                                          'CRP',
  cpr:                                          'CPR',
  cpu:                                          'CPU',
  technical_sheet:                              'TECHNICAL_SHEET',
  final_drawings:                               'FINAL_DRAWINGS',
  topographic_plan:                             'TOPOGRAPHIC_PLAN',
  location_plan:                                'LOCATION_PLAN',
  use_permit:                                   'USE_PERMIT',
  declaration_of_exemption_from_occupancy_permit: 'EXEMPTION_LU',
  subdivision_license:                          'SUBDIVISION_LICENSE',
  pip:                                          'PIP',
  energy_certificate:                           'ENERGY_CERTIFICATE',
  condo_atas:                                   'CONDO_ATAS',
}

const MONTH_KEY_PATTERN = /^(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)_(\d{4})$/i
const MONTH_NAME_TO_NUM: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4,  may: 5,  jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
}
function discoverBillingMonths(keys: string[]): Array<{ colKey: string; year: number; month: number }> {
  return keys
    .filter(k => k && MONTH_KEY_PATTERN.test(k))
    .map(k => {
      const m = k.match(MONTH_KEY_PATTERN)!
      return { colKey: k, month: MONTH_NAME_TO_NUM[m[1].toLowerCase()], year: parseInt(m[2]) }
    })
    .sort((a, b) => a.year !== b.year ? a.year - b.year : a.month - b.month)
}

const BASE_RENT_PATTERN = /^base_monthly_rent_(\d{4})$/i

function discoverBaseRentYears(keys: string[]): Array<{ colKey: string; year: number }> {
  return keys
    .filter(k => k && BASE_RENT_PATTERN.test(k))
    .map(k => ({
      colKey: k,
      year:   parseInt(k.match(BASE_RENT_PATTERN)![1]),
    }))
    .sort((a, b) => a.year - b.year)
}
// ─── RETURN TYPE ──────────────────────────────────────────────────────────────

export interface MapRowsResult {
  owners:              MappedOwner[]
  costCenters:         MappedCostCenter[]
  developments:        MappedDevelopment[]
  condominiums:        MappedCondominium[]
  assets:              MappedAsset[]
  assetOwners:         MappedAssetOwner[]
  appraisals:          MappedAssetAppraisal[]
  energyCertificates:  MappedEnergyCertificate[]
  assetDocuments:      MappedAssetDocument[]
  assetAmenities:      MappedAssetAmenity[]
  condoAssets:         MappedCondoAsset[]
  tenants:             MappedTenant[]
  leases:              MappedLease[]
  leaseAssets:         MappedLeaseAsset[]
  leaseAssetBaseRents: MappedLeaseAssetBaseRent[]
  rentBillings:        MappedRentBilling[]
  errors:              ImportError[]
  skipped:             number
}

// ─── MAIN MAP FUNCTION ────────────────────────────────────────────────────────

export function mapRows(rawRows: RawAssetRow[]): MapRowsResult {
  // De-duplication maps (keyed by natural unique key)
  const owners        = new Map<string, MappedOwner>()
  const costCenters   = new Map<string, MappedCostCenter>()
  const developments  = new Map<string, MappedDevelopment>()
  const condominiums  = new Map<string, MappedCondominium>()   // keyed by nif or name
  const tenants       = new Map<string, MappedTenant>()        // keyed by sapClientId or name
  const leases        = new Map<string, MappedLease>()         // keyed by contractCode|sapClientId|leaseStart

  // Arrays (one entry per asset row, possibly multiple per asset for billings/docs)
  const assets:              MappedAsset[]           = []
  const assetOwners:         MappedAssetOwner[]      = []
  const appraisals:          MappedAssetAppraisal[]  = []
  const energyCertificates:  MappedEnergyCertificate[] = []
  const assetDocuments:      MappedAssetDocument[]   = []
  const assetAmenities:      MappedAssetAmenity[]    = []
  const condoAssets:         MappedCondoAsset[]      = []
  const leaseAssets:         MappedLeaseAsset[]      = []
  const rentBillings:        MappedRentBilling[]     = []
  const leaseAssetBaseRents: MappedLeaseAssetBaseRent[] = []
  const errors:              ImportError[]           = []
  let   skipped = 0
   const allKeys = rawRows.length > 0 ? Object.keys(rawRows[0]) : []
  const billingMonthCols = discoverBillingMonths(allKeys)
  const baseRentYearCols = discoverBaseRentYears(allKeys)

  const now = new Date()

  rawRows.forEach((row, index) => {
    // Row 3 is the machine-key header (range:3 skips rows 0-2),
    // so data starts at index 0 = spreadsheet row 4.
    const rowNumber = index + 4

    try {

      // ── REQUIRED ────────────────────────────────────────────────────────────
      const moaiCode = safeKey(row['moai_code'])
      if (!moaiCode) {
        errors.push({ row: rowNumber, reason: 'Missing MOAI code — row skipped.' })
        skipped++
        return
      }

      const rawPropertyType = safeString(row['property_type'])
      const propertyType    = normalisePropertyType(rawPropertyType)
      if (!propertyType) {
        errors.push({ row: rowNumber, moaiCode, reason: `Unknown property type "${rawPropertyType}" — row skipped.` })
        skipped++
        return
      }
// ── START OF MANAGEMENT ─────────────────────────────────────────────────
const startOfManagementRaw = safeDate(row['start_of_management'])
const startOfManagement = startOfManagementRaw ?? new Date(Date.UTC(2025, 0, 1))  // fallback to Jan 1, 2025

      // ── OWNER ────────────────────────────────────────────────────────────────
      // Col 33: "owners" contains "1440 - EMERGE – MERE DEVELOPERS SA"
      // We use the full string as name and extract the numeric prefix as code.
      const ownerRaw  = safeString(row['owners'])
      const ownerCode = ownerRaw ? safeKey(extractOwnerCode(ownerRaw)) : ' '
      const ownerName = ownerRaw ? extractOwnerName(ownerRaw) : undefined

      if (ownerCode && ownerName && !owners.has(ownerCode)) {
        owners.set(ownerCode, { code: ownerCode, name: ownerName })
      }

      if (ownerCode) {
        assetOwners.push({
          assetMoaiCode:       moaiCode,
          ownerCode,
          ownershipPercentage: safeNumber(row['owner_percentage']),
        })
      }

      // Co-owner (optional second owner on the same row)
      const coOwnerRaw  = safeString(row['co_owner'])
      const coOwnerCode = coOwnerRaw ? safeKey(extractOwnerCode(coOwnerRaw)) : ' '
      const coOwnerName = coOwnerRaw ? extractOwnerName(coOwnerRaw) : undefined

      if (coOwnerCode && coOwnerName) {
        if (!owners.has(coOwnerCode)) {
          owners.set(coOwnerCode, { code: coOwnerCode, name: coOwnerName })
        }
        assetOwners.push({
          assetMoaiCode:       moaiCode,
          ownerCode:           coOwnerCode,
          ownershipPercentage: safeNumber(row['co_owner_percentage']),
        })
      }

      // ── COST CENTER ──────────────────────────────────────────────────────────
      const costCenterCode = safeKey(row['cost_centers_code'])
      // Col 116: "40207 - Edíficio Mota Galiza" — strip the code prefix for the name
      const costCenterRaw  = safeString(row['cost_centers'])
      const costCenterName = costCenterRaw ? extractOwnerName(costCenterRaw) : costCenterCode

      if (costCenterCode && costCenterName && !costCenters.has(costCenterCode)) {
        costCenters.set(costCenterCode, {
          code: costCenterCode,
          name: costCenterName,
          // annualBudget is in col 117
        })
      }

      // ── DEVELOPMENT ──────────────────────────────────────────────────────────
      const developmentName = safeString(row['developments'])
      if (developmentName && !developments.has(developmentName)) {
        developments.set(developmentName, {
          name:         developmentName,
          subRegion1:   safeString(row['sub_region_1']),
          subRegion2:   safeString(row['sub_region_2']),
          region:       safeString(row['region']),
          country:      normaliseCountry(safeString(row['country'])),
        })
      }

      // ── STATE ────────────────────────────────────────────────────────────────
      const state = normaliseState(safeString(row['asset_state'])) ?? 'VACANT'

      // ── LAT/LNG ──────────────────────────────────────────────────────────────
      let latitude:  number | undefined
      let longitude: number | undefined
      const latLng = safeString(row['latitude_longitude'])
      if (latLng) {
        const parts = latLng.split(',').map(s => s.trim())
        if (parts.length === 2) {
          latitude  = safeNumber(parts[0])
          longitude = safeNumber(parts[1])
        }
      }

      // ── CURRENCY ─────────────────────────────────────────────────────────────
      // Col 63 has "€" symbol — normalise to ISO code
      const currency = normaliseCurrency(safeString(row['currency'])) ?? 'EUR'

      // ── ASSET ────────────────────────────────────────────────────────────────
      assets.push({
        moaiCode,
        assetClassCode:        safeString(row['typology']) ?? 'UNKNOWN',
        propertyType,
        propertyUse:           safeString(row['property_use']),
        state,
        strategy:              safeString(row['strategy']),
        costCenterCode,
        developmentName,
        lot:                   safeString(row['lot']) ?? (row['lot'] != null ? String(row['lot']) : undefined),
        floor:                 safeString(row['floor']) ?? (row['floor'] != null ? String(row['floor']) : undefined),
        streetAddress:         safeString(row['street_address']),
        postalCode:            safeString(row['postal_code']),
        latitude,
        longitude,
        googleMapsUrl:         safeString(row['google_maps_url']),
        grossFloorAreaSqm:     safeNumber(row['gross_floor_area_sqm']),
        landAreaSqm:           safeNumber(row['land_area']),
        coveredAreaSqm:        safeNumber(row['covered_area']),
        uncoveredAreaSqm:      safeNumber(row['uncovered_area']),
        footprintAreaSqm:      safeNumber(row['footprint_area']),
        netAreaSqm:            safeNumber(row['net_area']),
        constructionYear:      safeNumber(row['construction_year']) ? Math.round(safeNumber(row['construction_year'])!) : undefined,
        okToSell:              safeBoolean(row['ok_sell']),
        propertyTaxRecord:     safeString(row['property_tax_record']),
        previousTaxRegNumber:  safeString(row['previous_tax_registration_number']),
        taxableValue:          safeNumber(row['taxable_value']),
        annualImiValue:        safeNumber(row['annual_imi_value']),
        imiTaxRate:            safeNumber(row['imi_tax_rate']),
        imiInstallments:       safeNumber(row['imi_installments']) ? Math.round(safeNumber(row['imi_installments'])!) : undefined,
        bookValue:             safeNumber(row['book_value']),
        appraisalValue:        safeNumber(row['appraised_value']),
appraisalDate: parseAppraisalDate(row['appraised_year']),
        sellingPrice:          safeNumber(row['selling_price']),
        impairments:           safePositiveNumber(safeString(row['impairments'])),
        currency,
        monthlyCondoCost:      safeNumber(row['monthly_condo_cost']),
        annualInsurance:       undefined, // not in this sheet
        annualMaintenanceCost: safeNumber(row['annual_maintenance_cost']),
        financingGuarantee:    safeBoolean(row['financing_guarantee']),
        description:           safeString(row['description']),
        observations:          safeString(row['observations']),

        startOfManagement
      })

      // ── APPRAISAL ────────────────────────────────────────────────────────────
     const appraisedValue   = safeNumber(row['appraised_value'])
const appraisalDate    = parseAppraisalDate(row['appraised_year'])
if (appraisedValue && appraisalDate) {
  appraisals.push({
    assetMoaiCode:  moaiCode,
    appraisedValue,
    appraisalYear:  appraisalDate.getFullYear(),
    appraisalDate,
  })
}

      // ── ENERGY CERTIFICATE ───────────────────────────────────────────────────
      const certRef      = safeString(row['energy_certificate_reference'])
      const certClass    = safeString(row['energy_class'])
      const certValidity = safeDate(row['energy_certificate_validity'])
      if (certRef && certClass && certValidity) {
        const normClass = normaliseEnergyClass(certClass)
        if (normClass) {
          energyCertificates.push({
            assetMoaiCode: moaiCode,
            reference:     certRef,
            class:         normClass,
            validUntil:    certValidity,
          })
        }
      }

      // ── ASSET DOCUMENTS ──────────────────────────────────────────────────────
      for (const [colKey, docType] of Object.entries(ASSET_DOC_COLUMNS)) {
        const val = safeString(row[colKey])
        if (val !== undefined) {
          // Any non-empty value = available; "Sim"/"Yes"/"1" = available, else flag as unavailable but recorded
          const isAvailable = ['sim', 'yes', '1', 's', 'true'].includes(val.toLowerCase())
          assetDocuments.push({
            assetMoaiCode: moaiCode,
            docType,
            isAvailable,
            notes: isAvailable ? undefined : val, // store the raw value as a note if not a clean boolean
          })
        }
      }

      // ── ASSET AMENITIES ──────────────────────────────────────────────────────
      assetAmenities.push({
        assetMoaiCode:   moaiCode,
        balcony:         safeBoolean(row['balcony']),
        office:          safeBoolean(row['office']),
        laundry:         safeBoolean(row['laundry']),
        terrace:         safeBoolean(row['terrace']),
        garage:          safeBoolean(row['garage']),  
        parkingSpot:     safeBoolean(row['parking_spot']),
        suites:          safeNumber(row['suites']) ? Math.round(safeNumber(row['suites'])!) : undefined,
        condoRoom:       safeBoolean(row['condo_room']),
        waterHeater:     safeBoolean(row['storage_water_heater']),
        solarPanels:     safeBoolean(row['solar_panels']),
        autoGate:        safeBoolean(row['auto_gate']),
        heatPump:        safeBoolean(row['heat_pump']),
        wallbox:         safeBoolean(row['wallbox']),
        centralHeating:  safeBoolean(row['central_heating']),
        airConditioning: safeBoolean(row['ar_conditioner']),
        equippedKitchen: safeBoolean(row['equipped_kitchen']),
        doorman:         safeBoolean(row['doorman']),
        cctv:            safeBoolean(row['cctv']),
        homeAutomation:  safeBoolean(row['home_automation']),
      })

      // ── CONDOMINIUM ──────────────────────────────────────────────────────────
      const condoName  = safeString(row['condo_name'])
      const condoNif   = safeKey(row['condo_nif'])
      const condoKey   = condoNif ?? condoName

      if (condoName && condoKey) {
  const existing = condominiums.get(condoKey)
  if (!existing) {
    condominiums.set(condoKey, {
      name:  condoName,
      nif:   condoNif,
      email: safeString(row['condo_email']),
      phone: safeString(row['condo_cell']),
    })
  } else if (!existing.nif && condoNif) {
    // Same condo, NIF just appeared — enrich the existing entry and re-key it
    condominiums.delete(condoKey)
    condominiums.set(condoNif, { ...existing, nif: condoNif })
  }
}

      if (condoName) {
        condoAssets.push({
          condoNif,
          condoName,
          assetMoaiCode:      moaiCode,
          quota:              safeNumber(row['condo_quota']),
          reserveFundMonthly: safeNumber(row['condo_reserve']),
          totalMonthlyFee:    safeNumber(row['monthly_condo_cost']),
          currency:           'EUR',
        })
      }

      // ── TENANT + LEASE + LEASE ASSET ─────────────────────────────────────────
      const tenantName    = safeString(row['tenants'])
      const sapClientId   = safeKey(row['sap_client_id']) ?? (row['sap_client_id'] != null ? String(row['sap_client_id']).trim() : undefined)
      const rawCode = safeString(row['contract_code']);
      const contractCode = rawCode ? safeKey(rawCode) : `AUTO-${moaiCode}`;
      const leaseStart    = safeDate(row['lease_start'])
      const leaseTermType = safeString(row['lease_term_type'])
      const rawLeaseEnd = safeDate(row['lease_end'])
      const renewalMonths = safeNumber(row['renewal_term_months'])
  ? Math.round(safeNumber(row['renewal_term_months'])!)
  : undefined


const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']

const baseRentByYear = new Map<number, number>()
for (const { year } of baseRentYearCols) {
  const colKey = `base_monthly_rent_${year}`
  const fromBaseRent = safeNumber(row[colKey])
  
  
  if (fromBaseRent != null) {
    baseRentByYear.set(year, fromBaseRent)
  } else {
    // fallback: scan Jan → Dec until we find a value
    const firstMonthValue = MONTH_KEYS
      .map(m => safeNumber(row[`${m}_${year}`]))
      .find(v => v != null)
    if (firstMonthValue != null) baseRentByYear.set(year, firstMonthValue)
  }
}

const baseRent = [...baseRentYearCols].reverse()
  .map(({ year }) => baseRentByYear.get(year))
  .find(v => v != null)

      if (tenantName && leaseStart && leaseTermType) {

        const normTermType = normaliseLeaseTermType(leaseTermType)
                const leaseEnd = resolveLeaseEnd(rawLeaseEnd, normTermType, renewalMonths)

        if (normTermType) {
          
          // Tenant de-dup: prefer sapClientId as key, fall back to name.
          // The key is what import-to-db uses to look up the DB tenantId.
          const tenantKey = sapClientId ?? tenantName.trim().toLocaleUpperCase();
          if (!tenants.has(tenantKey)) {
            tenants.set(tenantKey, {
              name:        tenantName,
              sapClientId: sapClientId,
              email:       safeString(row['tenant_email']),
              phone:       safeString(row['tenant_cell']),
            })
          }

          // Lease de-dup key — same tenantKey used in import-to-db lookup map
          const leaseKey = `${contractCode ?? ''}|${tenantKey}|${leaseStart.toISOString()}`
          if (!leases.has(leaseKey)) {
            leases.set(leaseKey, {
              contractCode,
              tenantKey,
              tenantSapClientId: sapClientId,   // undefined if no SAP ID
              tenantName,                        // always set — fallback for import-to-db
              assetMoaiCode: moaiCode,
              leaseStart,
              leaseEnd,
              termType:          normTermType,
              initialTermMonths: safeNumber(row['initial_term_months']) ? Math.round(safeNumber(row['initial_term_months'])!) : undefined,
              renewalTermMonths: renewalMonths,
              breakTermMonths:   safeNumber(row['break_term_months'])   ? Math.round(safeNumber(row['break_term_months'])!)   : undefined,
              termsDescription:  safeString(row['terms_description']),
              depositAmount: safeNumber(row['deposit_amount']),

            })
          }

          // LeaseAsset — one row per asset per lease
          if (baseRent != null) {
            leaseAssets.push({
              contractCode,
              tenantKey,
              tenantSapClientId: sapClientId,
              tenantName,
              leaseStart,
              assetMoaiCode: moaiCode,
              baseRent,
              rentCurrency:  'EUR',
            })
            // ── BASE RENT HISTORY ──────────────────────────────────────────────────

}
for (const { year } of baseRentYearCols) {
  const yr = baseRentByYear.get(year)
  if (!yr) continue
  leaseAssetBaseRents.push({
    contractCode,
    tenantKey,
    tenantSapClientId: sapClientId,
    tenantName,
    leaseStart,
    assetMoaiCode: moaiCode,
    year,
    baseRent: yr,
    currency: 'EUR',
  })
}

          // ── RENT BILLINGS ─────────────────────────────────────────────────
         // ── RENT BILLINGS ─────────────────────────────────────────────────
// ── RENT BILLINGS ─────────────────────────────────────────────────
for (const { colKey, year, month } of billingMonthCols) {
const billingDate = new Date(Date.UTC(year, month - 1, 1))
 const leaseStartUTC = leaseStart ? new Date(Date.UTC(leaseStart.getUTCFullYear(), leaseStart.getUTCMonth(), 1)) : null
  const leaseEndUTC = leaseEnd ? new Date(Date.UTC(leaseEnd.getUTCFullYear(), leaseEnd.getUTCMonth(), 1)) : null
  if (leaseStartUTC && billingDate < leaseStartUTC) continue
  if (leaseEndUTC && billingDate > leaseEndUTC) continue

  const isFuture = billingDate > now
  const amount = safeNumber(row[colKey])
  const effectiveBaseRent = baseRentByYear.get(year) ?? baseRent

  if (isFuture) {
    rentBillings.push({
      contractCode,
      tenantKey,
      tenantSapClientId: sapClientId,
      tenantName,
      leaseStart,
      assetMoaiCode: moaiCode,
      billingMonth:  billingDate,
      amountDue:     0,
      amountPaid:    0,
      currency:      'EUR',
      status:        'SCHEDULED',
    })
  } else if (amount != null && amount > 0) {
    rentBillings.push({
      contractCode,
      tenantKey,
      tenantSapClientId: sapClientId,
      tenantName,
      leaseStart,
      assetMoaiCode: moaiCode,
      billingMonth:  billingDate,
      amountDue:     0,
      amountPaid:    amount,
      currency:      'EUR',
      status:        'PAID',
    })
  } else if (effectiveBaseRent != null) {
    rentBillings.push({
      contractCode,
      tenantKey,
      tenantSapClientId: sapClientId,
      tenantName,
      leaseStart,
      assetMoaiCode: moaiCode,
      billingMonth:  billingDate,
      amountDue:     effectiveBaseRent,
      amountPaid:    0,
      currency:      'EUR',
      status:        'OVERDUE',
    })
  }
}
        }
      }

    } catch (err) {
      errors.push({
        row: rowNumber,
        reason: `Unexpected error: ${err instanceof Error ? err.message : String(err)}`,
      })
      skipped++
    }
  })

  return {
    owners:             Array.from(owners.values()),
    costCenters:        Array.from(costCenters.values()),
    developments:       Array.from(developments.values()),
    condominiums:       Array.from(condominiums.values()),
    assets,
    assetOwners,
    appraisals,
    energyCertificates,
    assetDocuments,
    assetAmenities,
    condoAssets,
    tenants:            Array.from(tenants.values()),
    leases:             Array.from(leases.values()),
    leaseAssets,
    leaseAssetBaseRents,
    rentBillings,
    errors,
    skipped,
  }
}

// ─── NORMALISERS ──────────────────────────────────────────────────────────────

function normaliseState(raw: string | undefined): typeof VALID_STATES[number] | undefined {
  if (!raw) return undefined
  const map: Record<string, typeof VALID_STATES[number]> = {
    'ARRENDADO':    'LEASED',    'LEASED':       'LEASED',
    'VAGO':         'VACANT',    'VACANT':       'VACANT',
    'OCUPADO':      'OCCUPIED',  'OCCUPIED':     'OCCUPIED',
    'COMODATO':     'BAILMENT',  'BAILMENT':     'BAILMENT',
    'CEDIDO':       'CEDED',     'CEDED':        'CEDED',
    'LITIGIOSO':    'LITIGATION','LITIGATION':   'LITIGATION',
    'CONDICIONADO': 'CONDITIONED','CONDITIONED': 'CONDITIONED',
    'CPCV':         'CPCV',
    'NOVO PROJETO': 'NEW_PROJECT','NEW PROJECT':  'NEW_PROJECT','NEW_PROJECT': 'NEW_PROJECT',
    'OPEN SPACE':   'OPEN_SPACE', 'OPEN_SPACE':   'OPEN_SPACE',
  }
  return map[raw.trim().toUpperCase()]
}

function normalisePropertyType(raw: string | undefined): typeof VALID_PROPERTY_TYPES[number] | undefined {
  if (!raw) return undefined
  const map: Record<string, typeof VALID_PROPERTY_TYPES[number]> = {
    'SERVIÇOS': 'SERVICES', 'SERVICOS': 'SERVICES', 'SERVICES': 'SERVICES',
    'COMERCIAL': 'COMMERCIAL', 'COMMERCIAL': 'COMMERCIAL',
    'RESIDENCIAL': 'RESIDENTIAL', 'RESIDENTIAL': 'RESIDENTIAL',
    'INDUSTRIAL': 'INDUSTRIAL_LOGISTICS', 'LOGÍSTICA': 'INDUSTRIAL_LOGISTICS',
    'LOGISTICA': 'INDUSTRIAL_LOGISTICS', 'INDUSTRIAL_LOGISTICS': 'INDUSTRIAL_LOGISTICS',
    'INDUSTRIAL/LOGÍSTICA': 'INDUSTRIAL_LOGISTICS',
    'HOTELARIA': 'HOSPITALITY', 'HOSPITALITY': 'HOSPITALITY', 'HOTEL': 'HOSPITALITY',
    'TERRENO': 'LAND', 'LAND': 'LAND',
    'INDUSTRIAL & LOGISTICS': 'INDUSTRIAL_LOGISTICS',

  }
  return map[raw.trim().toUpperCase()]
}

function normaliseLeaseTermType(raw: string): 'RENEWABLE' | 'NON_RENEWABLE' | 'FIXED_TERM' | undefined {
  const map: Record<string, 'RENEWABLE' | 'NON_RENEWABLE' | 'FIXED_TERM'> = {
    'RENEWABLE': 'RENEWABLE', 'RENOVÁVEL': 'RENEWABLE', 'RENOVAVEL': 'RENEWABLE',
    'NON_RENEWABLE': 'NON_RENEWABLE', 'NÃO RENOVÁVEL': 'NON_RENEWABLE',
    'NAO RENOVAVEL': 'NON_RENEWABLE', 'NÃO REN.': 'NON_RENEWABLE', 'NAO REN.': 'NON_RENEWABLE',
    'FIXED_TERM': 'FIXED_TERM', 'PRAZO FIXO': 'FIXED_TERM', 'FIXED': 'FIXED_TERM',
  }
  return map[raw.trim().toUpperCase()]
}

function normaliseEnergyClass(raw: string): 'A_PLUS' | 'A' | 'B' | 'B_MINUS' | 'C' | 'D' | 'E' | 'F' | 'G' | undefined {
  const map: Record<string, 'A_PLUS' | 'A' | 'B' | 'B_MINUS' | 'C' | 'D' | 'E' | 'F' | 'G'> = {
    'A+': 'A_PLUS', 'A_PLUS': 'A_PLUS', 'A': 'A',
    'B': 'B', 'B-': 'B_MINUS', 'B_MINUS': 'B_MINUS',
    'C': 'C', 'D': 'D', 'E': 'E', 'F': 'F', 'G': 'G',
  }
  return map[raw.trim().toUpperCase()]
}

function normaliseCurrency(raw: string | undefined): string {
  if (!raw) return 'EUR'
  const map: Record<string, string> = {
    '€': 'EUR', 'EUR': 'EUR', '$': 'USD', 'USD': 'USD', '£': 'GBP', 'GBP': 'GBP',
  }
  return map[raw.trim().toUpperCase()] ?? 'EUR'
}

function normaliseCountry(raw: string | undefined): string {
  if (!raw) return 'PT'
  const map: Record<string, string> = {
    'PORTUGAL': 'PT', 'PT': 'PT', 'SPAIN': 'ES', 'ESPANHA': 'ES', 'ES': 'ES',
  }
  return map[raw.trim().toUpperCase()] ?? raw.trim()
}

// "1440 - EMERGE – MERE DEVELOPERS SA"  →  "1440"
function extractOwnerCode(raw: string): string {
  const match = raw.match(/^(\S+)\s*[-–]/)
  return match ? match[1].trim() : raw.trim()
}

// "1440 - EMERGE – MERE DEVELOPERS SA"  →  "EMERGE – MERE DEVELOPERS SA"
function extractOwnerName(raw: string): string {
  const idx = raw.search(/[-–]/)
  return idx >= 0 ? raw.slice(idx + 1).trim() : raw.trim()
}

function resolveLeaseEnd(
  rawEnd:         Date | undefined,
  termType:       string | undefined,
  renewalMonths:  number | undefined,
): Date | undefined {
  if (!rawEnd) return undefined

  const now = new Date()

  // Se não é renovável, ou não tem renewal_term_months, devolve a data original
  if (termType !== 'RENEWABLE' || !renewalMonths || renewalMonths <= 0) {
    return rawEnd
  }

  // Se a data já é futura, não precisamos de fazer nada
  if (rawEnd > now) return rawEnd

  // Rolar a data para a frente até ser futura
let rolledEnd = new Date(Date.UTC(rawEnd.getUTCFullYear(), rawEnd.getUTCMonth(), rawEnd.getUTCDate()))
while (rolledEnd <= now) {
  rolledEnd = new Date(Date.UTC(rolledEnd.getUTCFullYear(), rolledEnd.getUTCMonth() + renewalMonths, rolledEnd.getUTCDate()))
}

  return rolledEnd
}

// Handles "- " or "-   " as zero/null (common in Portuguese spreadsheets)
function safePositiveNumber(raw: string | undefined): number | undefined {
  if (!raw) return undefined
  const cleaned = raw.replace(/[^0-9.,\-]/g, '').replace(',', '.')
  if (cleaned === '' || cleaned === '-') return undefined
  const n = parseFloat(cleaned)
  return isNaN(n) ? undefined : n
}
function parseAppraisalDate(raw: unknown): Date | undefined {
  if (raw == null || raw === '') return undefined

  if (raw instanceof Date) {
    return isNaN(raw.getTime()) ? undefined : raw
  }

 if (typeof raw === 'number' && Number.isInteger(raw) && raw > 1900 && raw < 2100) {
  return new Date(Date.UTC(raw, 0, 1))
}

  const d = new Date(String(raw))
  return isNaN(d.getTime()) ? undefined : d
}