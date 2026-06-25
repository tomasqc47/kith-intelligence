// ─── RAW ROW ──────────────────────────────────────────────────────────────────
// This is what comes straight out of the xlsx file before any cleaning.
// Every field is string | undefined because xlsx cells can be empty
// and SheetJS reads everything as strings by default.
export interface RawAssetRow {
  [key: string]: string | number | undefined
}

// ─── MAPPED SHAPES ────────────────────────────────────────────────────────────
// These are the clean, typed shapes that import-to-db.ts receives.
// They mirror your Prisma models but are not Prisma types —
// they're plain objects your importer logic controls.

export interface MappedOwner {
  code: string
  name: string
}

export interface MappedCostCenter {
  code: string
  name: string
}

// Development is now a pure grouping/location entity — no owner or coordinates.
// Country/region/subRegions live here; assets only override street-level fields.
export interface MappedDevelopment {
  name: string
  streetAddress?: string
  subRegion1?: string
  subRegion2?: string
  region?: string
  country?: string
}

// Condominium static contact info — financial terms per asset live on MappedCondoAsset.
export interface MappedCondominium {
  name: string
  nif?: string
  email?: string
  phone?: string
}

// Per-asset financial terms agreed with the condominium.
export interface MappedCondoAsset {
  condoNif: string    ,    // used to resolve the condominium FK
   condoName:           string     
  assetMoaiCode: string  // used to resolve the asset FK
  quota?: number
  reserveFundMonthly?: number
  totalMonthlyFee?: number
  currency?: string
}

export interface MappedAsset {
  moaiCode: string
  assetClassCode: string
  propertyType: string
  propertyUse?: string
  state: string
  strategy?: string

  // Org — ownership resolved via MappedAssetOwner, not a direct FK
  costCenterCode?: string
  developmentName?: string

  // Location (asset-level overrides only — country/region/subRegions on development)
  lot?: string
  floor?: string
  streetAddress?: string
  postalCode?: string
  latitude?: number
  longitude?: number
  googleMapsUrl?: string

  // Physical areas (m²)
  grossFloorAreaSqm?: number 
  landAreaSqm?: number
  coveredAreaSqm?: number
  uncoveredAreaSqm?: number
  footprintAreaSqm?: number
  netAreaSqm?: number
  constructionYear?: number

  // Operational flags
  okToSell?: boolean

  // Tax / official
  propertyTaxRecord?: string
  previousTaxRegNumber?: string
  taxableValue?: number
  annualImiValue?: number
  imiTaxRate?: number
  imiInstallments?: number

  // Financial
  bookValue?: number
  // Latest appraisal shortcut — full history imported via MappedAssetAppraisal
  appraisalValue?: number
  appraisalDate?: Date
  sellingPrice?: number
  impairments?: number
  currency?: string

  // Operational costs
  monthlyCondoCost?: number   // what we (owner) pay to the condo each month
  annualInsurance?: number
  annualMaintenanceCost?: number

  // Misc
  financingGuarantee?: boolean
  description?: string
  observations?: string

  // Management start Date
  startOfManagement?: Date

}

// Ownership split per asset — one row per owner per asset.
export interface MappedAssetOwner {
  assetMoaiCode: string  // used to resolve the asset FK
  ownerCode: string      // used to resolve the owner FK
  ownershipPercentage?: number
}

export interface MappedAssetAppraisal {
  assetMoaiCode: string
  appraisedValue: number
  appraisalYear: number
  appraisalDate?: Date
  appraiser?: string
}

export interface MappedEnergyCertificate {
  assetMoaiCode: string
  reference: string
  class: string
  validUntil: Date
  issuedOn?: Date
}

// One entry per document type — is_available + optional file URL.
export interface MappedAssetDocument {
  assetMoaiCode: string
  docType: string
  isAvailable: boolean
  fileUrl?: string
  notes?: string
}

export interface MappedAssetAmenity {
  assetMoaiCode: string
  balcony?: boolean
  office?: boolean
  laundry?: boolean
  terrace?: boolean
  garage?: boolean
  parkingSpot?: boolean
  suites?: number
  condoRoom?: boolean
  waterHeater?: boolean
  solarPanels?: boolean
  autoGate?: boolean
  heatPump?: boolean
  wallbox?: boolean
  centralHeating?: boolean
  airConditioning?: boolean
  equippedKitchen?: boolean
  doorman?: boolean
  cctv?: boolean
  homeAutomation?: boolean
}

export interface MappedTenant {
  name: string
  sapClientId?: string
  email?: string
  phone?: string
}

// ─── REPLACE THESE FOUR INTERFACES IN types.ts ───────────────────────────────

export interface MappedLease {
  contractCode?:      string
  tenantKey: string 
  tenantSapClientId?: string  // optional — use tenantName if absent
  tenantName?:        string  // fallback tenant identifier
  assetMoaiCode:      string
  leaseStart:         Date
  leaseEnd?:          Date
  termType:           string
  initialTermMonths?: number
  renewalTermMonths?: number
  breakTermMonths?:   number
  termsDescription?:  string
  depositAmount?:     number
  notes?:             string
}

export interface MappedLeaseAsset {
  contractCode?:      string
  tenantKey: string 
  tenantSapClientId?: string
  tenantName?:        string
  leaseStart:         Date
  assetMoaiCode:      string
  baseRent:           number
  rentCurrency?:      string
  notes?:             string
}

export interface MappedLeaseDocument {
  contractCode?:      string
    tenantKey: string 
  tenantSapClientId?: string
  tenantName?:        string
  leaseStart:         Date
  docType:            string
  isAvailable:        boolean
  fileUrl?:           string
  notes?:             string
}

export interface MappedRentBilling {
  contractCode?:      string
    tenantKey: string 
  tenantSapClientId?: string
  tenantName?:        string
  leaseStart:         Date
  assetMoaiCode:      string
  billingMonth:       Date
  amountDue:          number
  amountPaid?:        number
  currency?:          string
  status?:            string
  paidOn?:            Date
  notes?:             string
}
export interface MappedLeaseAssetBaseRent {
  contractCode?:      string
    tenantKey: string 
  tenantSapClientId?: string
  tenantName?:        string
  leaseStart:         Date
  assetMoaiCode:      string
  year:               number
  baseRent:           number
  currency?:          string
}

// ─── IMPORT RESULT ────────────────────────────────────────────────────────────
// What the API returns to the UI after processing the file.
// Gives the user a clear summary of what happened.

export interface ImportResult {
  success: boolean
  summary: {
    ownersProcessed: number
    costCentersProcessed: number
    developmentsProcessed: number
    condominiumsProcessed: number
    assetsProcessed: number
    assetOwnersProcessed: number
    appraisalsProcessed: number
    energyCertificatesProcessed: number
    assetDocumentsProcessed: number
    assetAmenitiesProcessed: number
    tenantsProcessed: number
    leasesProcessed: number
    leaseAssetsProcessed: number
    leaseDocumentsProcessed: number
    leaseAssetBaseRentsProcessed: number
    rentBillingsProcessed: number
    rowsSkipped: number

  }
  errors: ImportError[]
  durationMs: number
}

export interface ImportError {
  row: number
  moaiCode?: string
  reason: string
}