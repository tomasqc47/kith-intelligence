// etl/index.ts
// Main ETL orchestrator. Called by the cron job.
// Runs all 6 phases in order, logs to dashboard.etl_runs.
import { prisma as db, PrismaClient as DashboardClient } from '@meridian/reporting'
import { createLogger } from './utils/logger.js'
import { emptyRowCounts } from './utils/types.js'
import { runPhase1 } from './phases/phase1-dimensions.js'
import { runPhase2 } from './phases/phase2-facts.js'
import { runPhase3 } from './phases/phase3-mart-rent-trends.js'
import { runPhase4 } from './phases/phase4-mart-vacancy-scores.js'
import { runPhase5 } from './phases/phase5-mart-returns.js'

const log = createLogger('ETL')

;(db as any).$on('warn',  (e: any) => log.warn(e.message))
;(db as any).$on('error', (e: any) => log.error(e.message))

export async function runEtl(triggeredBy: 'SCHEDULE' | 'MANUAL' | 'WEBHOOK' = 'SCHEDULE') {
  log.info(`ETL started — triggered by: ${triggeredBy}`)

  // Create the ETL run log entry
  const run = await (db as any).etlRun.create({
    data: {
      status:      'RUNNING',
      triggeredBy,
    },
  })

  const rowsUpserted = emptyRowCounts()

  try {
    // ── Phase 1: Dimensions ──────────────────────────────────────────────────
    const p1 = await runPhase1(db)
    Object.assign(rowsUpserted, p1)

    // ── Phase 2: Facts ───────────────────────────────────────────────────────
    const p2 = await runPhase2(db)
    Object.assign(rowsUpserted, p2)

    // ── Phase 3: Mart — Rent Trends ──────────────────────────────────────────
    const p3 = await runPhase3(db)
    Object.assign(rowsUpserted, p3)

    // ── Phase 4: Mart — Vacancy, Lease Expiry, Asset Scores ─────────────────
    const p4 = await runPhase4(db)
    Object.assign(rowsUpserted, p4)

    // ── Phase 5: Mart — Returns, Value History, Amenity Impact ───────────────
    const p5 = await runPhase5(db)
    Object.assign(rowsUpserted, p5)

    // ── Mark run as successful ───────────────────────────────────────────────
    await (db as any).etlRun.update({
      where: { runId: run.runId },
      data: {
        status:       'SUCCESS',
        completedAt:  new Date(),
        rowsUpserted,
      },
    })

    log.info('ETL completed successfully')
    log.info(`Row counts: ${JSON.stringify(rowsUpserted, null, 2)}`)

  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    log.error('ETL failed', err)

    await (db as any).etlRun.update({
      where: { runId: run.runId },
      data: {
        status:       'FAILED',
        completedAt:  new Date(),
        rowsUpserted,
        errorMessage: message,
      },
    })

    throw err
  } finally {
    await db.$disconnect()
  }
}