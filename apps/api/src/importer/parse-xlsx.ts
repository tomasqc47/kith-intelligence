import * as XLSX from 'xlsx'
import type { RawAssetRow } from './types.js'

// ─── MAIN PARSE FUNCTION ──────────────────────────────────────────────────────
// Receives a Buffer (the raw xlsx file bytes from the HTTP request)
// and returns the rows from the relevant sheet as an array of raw objects.

export function parseXlsx(buffer: Buffer): {
  rows: RawAssetRow[]
  sheetName: string
} {
  // Read the workbook from the buffer — never from the filesystem.
  // 'buffer' type tells SheetJS this is raw bytes, not a file path.
  const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true })

  // Log what sheets are available — useful when you first see the real file.
  console.log('Sheets found in xlsx:', workbook.SheetNames)

  // Find the right sheet.
  // We look for a sheet whose name contains 'ATIVO' (case-insensitive)
  // because the SQL schema mentions LISTAGEM_ATIVOS.
  // This is flexible — if the sheet is named 'ATIVOS', 'Listagem Ativos',
  // 'LISTAGEM_ATIVOS' etc. it will still be found.
  const sheetName = workbook.SheetNames.find((name: string) =>
    name.toUpperCase().includes('ATIVO')
  ) ?? workbook.SheetNames[0] // fallback to first sheet if none match

  if (!sheetName) {
    throw new Error('No sheets found in the uploaded xlsx file.')
  }

  const sheet = workbook.Sheets[sheetName]

  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" could not be read.`)
  }

  // sheet_to_json converts the sheet into an array of plain objects.
  // Each object represents one row. The keys are the column headers
  // from row 1 of the sheet.
  // defval: '' means empty cells become empty strings instead of undefined —
  // easier to handle downstream.
  const rows = XLSX.utils.sheet_to_json<RawAssetRow>(sheet, {
    defval: '',
    raw: true , // return formatted strings, not raw numbers for dates
    range: 2,
  })

  console.log(`Parsed ${rows.length} rows from sheet "${sheetName}"`)

  return { rows, sheetName }
}

// ─── HELPER: SAFE STRING ──────────────────────────────────────────────────────
// Converts any cell value to a clean trimmed string or undefined.
// Used extensively in map-rows.ts.

export function safeString(value: unknown): string | undefined {
  if (value === null || value === undefined || value === '') return undefined
  return String(value).trim()
}



export function safeKey(value: unknown): string {
  if (value === null || value === undefined || value === '') return '';
  return String(value).trim().toUpperCase();
}




// ─── HELPER: SAFE NUMBER ──────────────────────────────────────────────────────
// Converts any cell value to a number or undefined.
// Handles European number formatting (comma as decimal separator).

export function safeNumber(value: unknown): number | undefined {
  if (value === null || value === undefined || value === '') return undefined
  // Replace comma decimal separator with period — common in Portuguese xlsx files
  const cleaned = String(value).replace(',', '.').replace(/[^0-9.-]/g, '')
  const num = parseFloat(cleaned)
  return isNaN(num) ? undefined : num
}

// ─── HELPER: SAFE BOOLEAN ─────────────────────────────────────────────────────
// Converts common truthy string values to boolean.

export function safeBoolean(value: unknown): boolean {
  const str = String(value).trim().toUpperCase()
  return ['TRUE', 'SIM', 'YES', '1', 'S'].includes(str)
}

export function safeDate(value: unknown): Date | undefined {
  if (value === null || value === undefined || value === '') return undefined

  // JS Date objects (SheetJS cellDates:true)
  if (value instanceof Date) {
    if (isNaN(value.getTime())) return undefined
  return new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()))
  }

  // Excel date serial (numeric) — days since Dec 30 1899
  if (typeof value === 'number') {
    if (value < 1 || value > 73050) return undefined   // 73050 ≈ year 2100
    const d = new Date(Date.UTC(1899, 11, 30) + value * 86400000)
    return isNaN(d.getTime()) ? undefined : d
  }

  // String fallback
  const str = String(value).trim()
  if (!str) return undefined
  const d = new Date(str)
if (isNaN(d.getTime())) return undefined
return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()))}