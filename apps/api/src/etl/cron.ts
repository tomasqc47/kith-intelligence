// etl/cron.ts
// Cron job entry point. Schedules the ETL to run nightly at 02:00.
// Run with: npx ts-node etl/cron.ts
// Or register in your process manager / Vercel cron / Railway cron.

import cron from 'node-cron'
import { runEtl } from './index.js'
import { createLogger } from './utils/logger.js'

const log = createLogger('Cron')

// ── Schedule: every day at 02:00 ─────────────────────────────────────────────
// Cron format: second(opt) minute hour day-of-month month day-of-week
// '0 2 * * *' = at 02:00 every day
const CRON_SCHEDULE = process.env.ETL_CRON_SCHEDULE ?? '0 2 * * *'

log.info(`Registering ETL cron job with schedule: ${CRON_SCHEDULE}`)

cron.schedule(CRON_SCHEDULE, async () => {
  log.info('Cron triggered — starting ETL run')
  try {
    await runEtl('SCHEDULE')
  } catch (err) {
    // Error is already logged and persisted to etl_runs inside runEtl.
    // We catch here so the cron process doesn't crash and miss future runs.
    log.error('ETL run failed — cron process will continue', err)
  }
}, {
  timezone: 'Europe/Lisbon',
})

log.info('ETL cron job registered. Waiting for next scheduled run...')

// ── Manual trigger via HTTP (optional) ───────────────────────────────────────
// Exposes a minimal HTTP endpoint so you can trigger the ETL from your app's
// admin panel without redeploying.
// POST /trigger  →  runs ETL immediately
// GET  /status   →  returns last ETL run status from DB

import http from 'http'
import { prisma as dashboardDb } from '@meridian/reporting'

const PORT = process.env.ETL_PORT ? parseInt(process.env.ETL_PORT) : 3003

const server = http.createServer(async (req, res) => {
  res.setHeader('Content-Type', 'application/json')

  // Simple auth check — pass ETL_SECRET in Authorization header
  const secret = process.env.ETL_SECRET
  if (secret) {
    const auth = req.headers['authorization']
    if (auth !== `Bearer ${secret}`) {
      res.writeHead(401)
      res.end(JSON.stringify({ error: 'Unauthorized' }))
      return
    }
  }

  if (req.method === 'POST' && req.url === '/trigger') {
    log.info('Manual trigger received via HTTP')
    res.writeHead(202)
    res.end(JSON.stringify({ message: 'ETL started' }))

    // Run async — don't block the HTTP response
    runEtl('MANUAL').catch(err =>
      log.error('Manual ETL run failed', err)
    )
    return
  }

 if (req.method === 'GET' && req.url === '/status') {
  try {
    const lastRun = await (dashboardDb as any).etlRun.findFirst({
      orderBy: { startedAt: 'desc' },
    })
    res.writeHead(200)
    res.end(JSON.stringify(lastRun))
  } catch (err) {
    res.writeHead(500)
    res.end(JSON.stringify({ error: 'Failed to fetch status' }))
  }
  return
}

  res.writeHead(404)
  res.end(JSON.stringify({ error: 'Not found' }))
})

server.listen(PORT, () => {
  log.info(`ETL HTTP server listening on port ${PORT}`)
  log.info(`  POST /trigger — run ETL immediately`)
  log.info(`  GET  /status  — last run status`)
})