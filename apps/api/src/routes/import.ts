import { Hono } from 'hono'
import { parseXlsx } from '../importer/parse-xlsx.js'
import { mapRows } from '../importer/map-rows.js'
import { importToDb } from '../importer/import-to-db.js'
import type { ImportResult } from '../importer/types.js'

export const importRouter = new Hono()

// ─── POST /import/xlsx ────────────────────────────────────────────────────────
// Receives a multipart form upload with a field named 'file'.
// Parses, maps, and imports the xlsx into the database.
// Returns a JSON summary of what happened.

importRouter.post('/xlsx', async (c) => {
  const startTime = Date.now()

  // ── 1. GET THE FILE FROM THE REQUEST ───────────────────────────────────────
  // The UI sends the file as multipart/form-data.
  // Hono parses this with parseBody() — no extra middleware needed.
  const body = await c.req.parseBody()
  const file = body['file']

  // Validate that something was actually sent
  if (!file) {
    return c.json<ImportResult>({
      success: false,
      summary: {
        ownersProcessed: 0,
        costCentersProcessed: 0,
        developmentsProcessed: 0,
        assetsProcessed: 0,
        rowsSkipped: 0,
      },
      errors: [{ row: 0, reason: 'No file received. Make sure the form field is named "file".' }],
      durationMs: 0,
    }, 400)
  }

  // Validate it's actually a File object, not a plain string
  if (!(file instanceof File)) {
    return c.json<ImportResult>({
      success: false,
      summary: {
        ownersProcessed: 0,
        costCentersProcessed: 0,
        developmentsProcessed: 0,
        assetsProcessed: 0,
        rowsSkipped: 0,
      },
      errors: [{ row: 0, reason: 'Invalid upload. Expected a file.' }],
      durationMs: 0,
    }, 400)
  }

  // Validate the file extension
  const fileName = file.name.toLowerCase()
  if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls')) {
    return c.json<ImportResult>({
      success: false,
      summary: {
        ownersProcessed: 0,
        costCentersProcessed: 0,
        developmentsProcessed: 0,
        assetsProcessed: 0,
        rowsSkipped: 0,
      },
      errors: [{ row: 0, reason: `Invalid file type "${file.name}". Only .xlsx and .xls files are accepted.` }],
      durationMs: 0,
    }, 400)
  }

  // ── 2. CONVERT FILE TO BUFFER ──────────────────────────────────────────────
  // SheetJS needs a Node.js Buffer, not a Web API File object.
  // arrayBuffer() reads the entire file into memory — fine for xlsx files.
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // ── 3. PARSE ───────────────────────────────────────────────────────────────
  // Extract raw rows from the xlsx sheet.
  let rows
  let sheetName

  try {
    const parsed = parseXlsx(buffer)
    rows = parsed.rows
    sheetName = parsed.sheetName
  } catch (err) {
    return c.json<ImportResult>({
      success: false,
      summary: {
        ownersProcessed: 0,
        costCentersProcessed: 0,
        developmentsProcessed: 0,
        assetsProcessed: 0,
        rowsSkipped: 0,
      },
      errors: [{
        row: 0,
        reason: `Failed to read xlsx file: ${err instanceof Error ? err.message : String(err)}`,
      }],
      durationMs: Date.now() - startTime,
    }, 422)
  }

  // Guard against empty files
  if (rows.length === 0) {
    return c.json<ImportResult>({
      success: false,
      summary: {
        ownersProcessed: 0,
        costCentersProcessed: 0,
        developmentsProcessed: 0,
        assetsProcessed: 0,
        rowsSkipped: 0,
      },
      errors: [{ row: 0, reason: `Sheet "${sheetName}" is empty.` }],
      durationMs: Date.now() - startTime,
    }, 422)
  }

  // ── 4. MAP ─────────────────────────────────────────────────────────────────
  // Transform raw rows into clean Prisma-ready shapes.
  const { owners, costCenters, developments, assets, errors, skipped } = mapRows(rows)

  // If every single row failed mapping, stop here — nothing to import
  if (assets.length === 0) {
    return c.json<ImportResult>({
      success: false,
      summary: {
        ownersProcessed: 0,
        costCentersProcessed: 0,
        developmentsProcessed: 0,
        assetsProcessed: 0,
        rowsSkipped: skipped,
      },
      errors,
      durationMs: Date.now() - startTime,
    }, 422)
  }

  // ── 5. IMPORT TO DATABASE ──────────────────────────────────────────────────
  let dbResult
  try {
    dbResult = await importToDb({ owners, costCenters, developments, assets })
  } catch (err) {
    // Database write failed — return 500 with the error
    return c.json<ImportResult>({
      success: false,
      summary: {
        ownersProcessed: 0,
        costCentersProcessed: 0,
        developmentsProcessed: 0,
        assetsProcessed: 0,
        rowsSkipped: skipped,
      },
      errors: [{
        row: 0,
        reason: `Database error: ${err instanceof Error ? err.message : String(err)}`,
      }],
      durationMs: Date.now() - startTime,
    }, 500)
  }

  // ── 6. RETURN RESULT ───────────────────────────────────────────────────────
  // Always return 200 even if some rows were skipped —
  // a partial success is still a success.
  // The UI uses the errors array to show which rows need fixing.
  const durationMs = Date.now() - startTime

  console.log(`Import completed in ${durationMs}ms — ${dbResult.assetsProcessed} assets processed, ${skipped} skipped`)

  return c.json<ImportResult>({
    success: true,
    summary: {
      ownersProcessed:      dbResult.ownersProcessed,
      costCentersProcessed: dbResult.costCentersProcessed,
      developmentsProcessed: dbResult.developmentsProcessed,
      assetsProcessed:      dbResult.assetsProcessed,
      rowsSkipped:          skipped,
    },
    errors, // rows that were skipped — empty array if everything worked
    durationMs,
  }, 200)
})