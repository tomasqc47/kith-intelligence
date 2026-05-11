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

export interface MappedDevelopment {
  name: string
  ownerCode?: string
  latitude?: number
  longitude?: number
  googleMapsUrl?: string
}

export interface MappedAsset {
  moaiCode: string
  assetClassCode: string
  propertyType: string
  state: string
  ownerCode: string
  costCenterCode?: string
  developmentName?: string
  lot?: string
  floor?: string
  streetAddress?: string
  postalCode?: string
  country?: string
  region?: string
  subRegion1?: string
  subRegion2?: string
  latitude?: number
  longitude?: number
  googleMapsUrl?: string
  grossFloorAreaSqm?: number
  propertyTaxRecord?: string
  taxableValue?: number
  annualImiValue?: number
  imiTaxRate?: number
  imiInstallments?: number
  bookValue?: number
  sellingPrice?: number
  impairments?: number
  monthlyCondoCost?: number
  annualInsurance?: number
  annualMaintenanceCost?: number
  propertyUse?: string
  description?: string
  observations?: string
  financingGuarantee?: boolean
  currency?: string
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
    assetsProcessed: number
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